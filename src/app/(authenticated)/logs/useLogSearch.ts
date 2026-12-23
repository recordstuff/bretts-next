import { useEffect, useMemo, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { logClient } from '@/clients/LogClient'
import { useTableSort } from '@/hooks/useTableSort'
import { LogAttributeFilter } from '@/models/LogAttributeFilter'
import { LogEventLevel } from '@/models/LogEventLevel'
import { LogFilterOperator, logFilterNeedsValue } from '@/models/LogFilterOperator'
import { LogSearchResult } from '@/models/LogSearchParameters'
import { LogsSortColumn } from '@/models/LogsSortColumn'
import { LogSummary } from '@/models/LogSummary'
import { emptyPaginationResult } from '@/models/PaginationResult'
import { SortDirection } from '@/models/SortDirection'

export const timeRanges = {
    all: 'All time',
    '15': 'Last 15 minutes',
    '60': 'Last hour',
    '1440': 'Last 24 hours',
    '10080': 'Last 7 days',
    custom: 'Custom range',
}

export interface LogFilters {
    text: string
    range: keyof typeof timeRanges
    from: string
    to: string
    levels: LogEventLevel[]
    attributes: LogAttributeFilter[]
}

const initialFilters: LogFilters = {
    text: '', range: 'all', from: '', to: '', levels: [], attributes: [],
}

interface ViewerState {
    filters: LogFilters
    page: number
    sortColumn: LogsSortColumn
    sortDirection: SortDirection
    snapshotId?: number
    asOf: number
}

const returnKey = 'LogViewerReturn'

function initialView(): ViewerState {
    const saved = sessionStorage.getItem(returnKey)
    if (saved) {
        return JSON.parse(saved)
    }
    return {
        filters: initialFilters, page: 1, sortColumn: LogsSortColumn.TimeStamp,
        sortDirection: SortDirection.Descending, asOf: Date.now(),
    }
}

function validate(filters: LogFilters) {
    if (filters.range === 'custom' && filters.from && filters.to && filters.from > filters.to) {
        return 'From must be earlier than or equal to To.'
    }
    for (const filter of filters.attributes) {
        if (!filter.Attribute) {
            return 'Select an attribute to filter by.'
        }
        if (logFilterNeedsValue(filter.Operator) && !filter.Value?.trim()) {
            return 'Enter a value for the attribute filter.'
        }
        if (numericOperators.has(filter.Operator) && !Number.isFinite(Number(filter.Value))) {
            return 'Enter a number for the attribute comparison.'
        }
    }
    return ''
}

const numericOperators = new Set([
    LogFilterOperator.GreaterThan, LogFilterOperator.GreaterThanOrEqual,
    LogFilterOperator.LessThan, LogFilterOperator.LessThanOrEqual,
])

function timeBounds(filters: LogFilters, asOf: number) {
    let From = null
    let To = null
    if (filters.range === 'custom') {
        if (filters.from) {
            From = new Date(filters.from).toISOString()
        }
        if (filters.to) {
            const end = new Date(filters.to)
            // Include the entire selected minute. SQL datetime rounds .999 to the next second.
            end.setSeconds(59, 997)
            To = end.toISOString()
        }
    }
    else if (filters.range !== 'all') {
        From = new Date(asOf - Number(filters.range) * 60000).toISOString()
        To = new Date(asOf).toISOString()
    }
    return { From, To }
}

const empty = emptyPaginationResult<LogSummary>()

export function useLogSearch() {
    const [initial] = useState(initialView)
    const [page, setPage] = useState(initial.page)
    const [filters, setFilters] = useState(initial.filters)
    const [attributesOpen, setAttributesOpen] = useState(initial.filters.attributes.length > 0)
    const [expanded, setExpanded] = useState<string>()
    const [automatic, setAutomatic] = useState(false)
    const [asOf, setAsOf] = useState(initial.asOf)
    const snapshot = useRef(initial.snapshotId)
    const { sortColumn, sortDirection, handleSort } = useTableSort(initial.sortColumn, setPage, initial.sortDirection)
    const request = useMemo(() => ({ filters, page, sortColumn, sortDirection, asOf }),
        [filters, page, sortColumn, sortDirection, asOf])
    const [response, setResponse] = useState<{
        request: typeof request
        result: LogSearchResult
        updated?: Date
        error?: string
    }>()
    const validation = validate(filters)
    const loading = !validation && response?.request !== request
    const paused = page !== 1 || !!expanded || !!validation || !!response?.error

    useEffect(() => {
        sessionStorage.removeItem(returnKey)
    }, [])

    useEffect(() => {
        if (validation) return
        const controller = new AbortController()
        const { signal } = controller
        const load = async () => {
            try {
                const result = await logClient.getLogs({
                    Page: page,
                    PageSize: 50,
                    SnapshotId: snapshot.current,
                    SearchText: filters.text.trim() || null,
                    ...timeBounds(filters, asOf),
                    Level: null,
                    Levels: filters.levels,
                    SortColumn: sortColumn,
                    SortDirection: sortDirection,
                    AttributeFilters: filters.attributes,
                }, signal)
                if (signal.aborted) return
                snapshot.current = result.SnapshotId
                if (page > Math.max(1, result.PageCount)) {
                    setPage(Math.max(1, result.PageCount))
                    return
                }
                setResponse({ request, result, updated: new Date() })
            }
            catch (exception) {
                if (signal.aborted) return
                let error = 'Could not load events. Please try again.'
                if (isAxiosError(exception) && exception.response?.status === 400) {
                    error = 'Check the dates and filter values.'
                    if (typeof exception.response.data === 'string') error = exception.response.data
                }
                setResponse({ request, result: empty, error })
            }
        }
        let delay = 0
        if (filters.text || filters.attributes.length) delay = 250
        const timer = window.setTimeout(load, delay)
        return () => {
            window.clearTimeout(timer)
            controller.abort()
        }
    }, [request, validation, filters, page, sortColumn, sortDirection, asOf])

    function refresh() {
        snapshot.current = undefined
        setAsOf(Date.now())
        setPage(1)
        setExpanded(undefined)
    }

    useEffect(() => {
        if (!automatic || paused || loading) return
        const timer = window.setInterval(() => {
            if (!document.hidden) refresh()
        }, 15000)
        return () => window.clearInterval(timer)
    }, [automatic, paused, loading])

    function changeFilters(changes: Partial<LogFilters>) {
        setFilters(current => ({ ...current, ...changes }))
        refresh()
    }

    function filterByProperty(filter: LogAttributeFilter) {
        const otherFilters = filters.attributes.filter(existing =>
            existing.Attribute !== filter.Attribute || existing.Operator !== filter.Operator)
        setAttributesOpen(true)
        changeFilters({ attributes: [...otherFilters, filter] })
    }

    function rememberView(adding: boolean) {
        let view: ViewerState = { ...request, snapshotId: snapshot.current }
        if (adding) view = { ...request, page: 1, asOf: Date.now() }
        sessionStorage.setItem(returnKey, JSON.stringify(view))
    }

    let result = response?.result ?? empty
    let error = response?.error
    if (validation) result = empty
    if (loading || validation) error = undefined

    return {
        result, error, loading, validation, updated: response?.updated,
        filters, changeFilters, clear: () => changeFilters(initialFilters), refresh, rememberView,
        attributesOpen, setAttributesOpen, filterByProperty,
        automatic, setAutomatic, paused, expanded, setExpanded,
        sortColumn, sortDirection,
        handleSort(column: LogsSortColumn) {
            setExpanded(undefined)
            handleSort(column)
        },
        setPage(next: Parameters<typeof setPage>[0]) {
            setExpanded(undefined)
            setPage(next)
        },
    }
}
