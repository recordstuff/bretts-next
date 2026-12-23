import { useEffect, useMemo, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { logClient } from '@/clients/LogClient'
import { useTableSort } from '@/hooks/useTableSort'
import { toLocalDateTime } from '@/helpers/toLocalDateTime'
import { LOG_VIEWER_RETURN_KEY, LogSearchDefinition, SavedLogSearch } from '@/models/SavedLogSearch'
import { narrowSearch } from './narrowSearch'
import { LogAttributeFilter, LogAttributeGroup } from '@/models/LogAttributeFilter'
import { LogEventLevel } from '@/models/LogEventLevel'
import { LogFilterOperator, logFilterNeedsValue } from '@/models/LogFilterOperator'
import { LogSearchResult } from '@/models/LogSearchParameters'
import { LogsSortColumn } from '@/models/LogsSortColumn'
import { LogSummary } from '@/models/LogSummary'
import { emptyPaginationResult } from '@/models/PaginationResult'
import { SortDirection } from '@/models/SortDirection'

export interface LogFilters {
    text: string
    range: LogSearchDefinition['Range']
    from: string
    to: string
    levels: LogEventLevel[]
    groups: LogAttributeGroup[]
    matchAnyGroup: boolean
}

const initialFilters: LogFilters = {
    text: '', range: 'all', from: '', to: '', levels: [], groups: [], matchAnyGroup: false,
}

type SearchIdentity = Pick<SavedLogSearch, 'Guid' | 'Name'>

interface ViewerState {
    saved?: SearchIdentity
    filters: LogFilters
    page: number
    sortColumn: LogsSortColumn
    sortDirection: SortDirection
    snapshotId?: number
    asOf: number
}

function initialView(): ViewerState {
    const saved = sessionStorage.getItem(LOG_VIEWER_RETURN_KEY)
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
    if (filters.range === 'custom' && !filters.from && !filters.to) return 'Choose a start or end date.'
    if (filters.text.length > 4000) return 'Search text is limited to 4,000 characters.'
    const conditions = filters.groups.flatMap(group => group.Filters)
    if (conditions.length > 64) return 'Use up to 64 conditions per search.'
    for (const filter of conditions) {
        if (!filter.Attribute.trim()) {
            return 'Select an attribute to filter by.'
        }
        if ((filter.Value?.length ?? 0) > 4000) return 'Filter values are limited to 4,000 characters.'
        if (logFilterNeedsValue(filter.Operator) && !filter.Value?.trim()) {
            return 'Enter a value for the attribute filter.'
        }
        if (numericOperators.has(filter.Operator) && !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(filter.Value?.trim() ?? '')) {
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
    const [saved, setSaved] = useState(initial.saved)
    const [attributesOpen, setAttributesOpen] = useState(false)
    const [expanded, setExpanded] = useState<string>()
    const [automatic, setAutomatic] = useState(false)
    const [asOf, setAsOf] = useState(initial.asOf)
    const snapshot = useRef(initial.snapshotId)
    const { sortColumn, sortDirection, handleSort, setSort } = useTableSort(initial.sortColumn, setPage, initial.sortDirection)
    const request = useMemo(() => ({ filters, page, sortColumn, sortDirection, asOf }),
        [filters, page, sortColumn, sortDirection, asOf])
    const [response, setResponse] = useState<{
        request: typeof request
        result: LogSearchResult
        updated?: Date
        error?: string
    }>()
    const criteria = useMemo(() => ({
        SearchText: filters.text.trim() || null,
        Levels: filters.levels,
        SortColumn: sortColumn,
        SortDirection: sortDirection,
        AttributeGroups: filters.groups,
        MatchAnyGroup: filters.matchAnyGroup,
    }), [filters, sortColumn, sortDirection])

    function definition(): LogSearchDefinition {
        let bounds: { From: string | null, To: string | null } = { From: null, To: null }
        if (filters.range === 'custom') bounds = timeBounds(filters, asOf)
        return { ...criteria, Range: filters.range, ...bounds }
    }

    const validation = validate(filters)
    const loading = !validation && response?.request !== request
    const paused = page !== 1 || !!expanded || !!validation || !!response?.error

    useEffect(() => {
        sessionStorage.removeItem(LOG_VIEWER_RETURN_KEY)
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
                    ...criteria,
                    ...timeBounds(filters, asOf),
                    Level: null,
                    AttributeFilters: [],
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
        if (filters.text || filters.groups.length) delay = 250
        const timer = window.setTimeout(load, delay)
        return () => {
            window.clearTimeout(timer)
            controller.abort()
        }
    }, [request, validation, filters, page, criteria, asOf])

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
        const groups = narrowSearch(filters.groups, filters.matchAnyGroup, filter)
        setAttributesOpen(true)
        changeFilters({ groups })
    }

    function loadSearch(search: SavedLogSearch) {
        const { Definition: definition } = search
        setSaved({ Guid: search.Guid, Name: search.Name })
        setSort(definition.SortColumn, definition.SortDirection)
        setAttributesOpen(false)
        changeFilters({
            text: definition.SearchText ?? '',
            range: definition.Range,
            from: toLocalDateTime(definition.From),
            to: toLocalDateTime(definition.To),
            levels: definition.Levels,
            groups: definition.AttributeGroups,
            matchAnyGroup: definition.MatchAnyGroup,
        })
    }

    function rememberView(adding: boolean) {
        let view: ViewerState = { ...request, snapshotId: snapshot.current }
        if (adding) view = { ...request, page: 1, asOf: Date.now() }
        sessionStorage.setItem(LOG_VIEWER_RETURN_KEY, JSON.stringify({ ...view, saved }))
    }

    let result = response?.result ?? empty
    let error = response?.error
    if (validation) result = empty
    if (loading || validation) error = undefined

    return {
        result, error, loading, validation, updated: response?.updated,
        filters, changeFilters, refresh, rememberView, saved, setSaved, definition, loadSearch,
        clear() {
            changeFilters(initialFilters)
            setAttributesOpen(false)
            setSaved(undefined)
        },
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
