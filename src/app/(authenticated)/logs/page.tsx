'use client'

import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { Alert, Button, TableBody, TableCell, TableRow } from '@mui/material'
import { Fragment, useContext, useEffect, useRef } from 'react'
import { LeftDrawerContext } from '@/components/LeftDrawerProvider'
import PaginatedEntityList from '@/components/PaginatedEntityList'
import SortableTableHead from '@/components/SortableTableHead'
import { getLogEventLevelName } from '@/models/LogEventLevel'
import { LogsSortColumn } from '@/models/LogsSortColumn'
import LogInspector from './LogInspector'
import LogToolbar from './LogToolbar'
import { useLogSearch } from './useLogSearch'
import styles from './logs.module.css'

const columns = [
    { label: 'Timestamp', column: LogsSortColumn.TimeStamp },
    { label: 'Level', column: LogsSortColumn.Level },
    { label: 'Message', column: LogsSortColumn.Message },
    { label: 'Source', column: LogsSortColumn.SourceContext },
] as const

const localDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const localTime = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3, hourCycle: 'h23',
})

function Timestamp({ value }: { value: string | null }) {
    if (!value) return <>No timestamp</>
    const timestamp = new Date(value)
    return (
        <time dateTime={value} title={`${value} · Shown in ${localDate.resolvedOptions().timeZone}`}>
            {localTime.format(timestamp)}
            <small>{localDate.format(timestamp)}</small>
        </time>
    )
}

export default function Logs() {
    const { firstBreadcrumb, setPageTitle } = useContext(LeftDrawerContext)
    const viewer = useLogSearch()
    const section = useRef<HTMLElement>(null)
    const attributesButton = useRef<HTMLButtonElement>(null)
    const { result, expanded, setExpanded, error, validation } = viewer

    function focusViewer(target = section.current) {
        target?.focus({ preventScroll: true })
        section.current?.scrollIntoView({ block: 'start' })
    }

    useEffect(() => {
        setPageTitle('Log Viewer')
        firstBreadcrumb({ title: 'Log', url: '/logs' })
    }, [setPageTitle, firstBreadcrumb])

    let emptyMessage = <>No events match these filters. <Button onClick={viewer.clear}>Clear filters</Button></>
    if (validation) emptyMessage = <>Complete the filters above to view events.</>
    if (error) {
        emptyMessage = <Alert severity="error" action={<Button onClick={viewer.refresh}>Retry</Button>}>{error}</Alert>
    }

    return (
        <section ref={section} tabIndex={-1} className={styles.viewer} aria-label="Log viewer">
            <PaginatedEntityList
                filters={<LogToolbar viewer={viewer} attributesButton={attributesButton} />}
                paginationResult={result}
                setPage={next => {
                    viewer.setPage(next)
                    focusViewer()
                }}
                loading={viewer.loading}
                columnCount={columns.length}
                emptyMessage={emptyMessage}
                tableClassName={styles.events}
            >
                <SortableTableHead
                    columns={columns}
                    onSort={viewer.handleSort}
                    sortColumn={viewer.sortColumn}
                    sortDirection={viewer.sortDirection}
                />
                <TableBody>
                    {result.Items.map(log => {
                        const open = expanded === log.Guid
                        let regionId
                        if (open) regionId = `event-${log.Guid}`
                        const level = getLogEventLevelName(log.Level) || 'Unknown'
                        const message = log.Message || 'No message'
                        const toggle = () => {
                            if (open) setExpanded(undefined)
                            else setExpanded(log.Guid)
                        }

                        return (
                            <Fragment key={log.Guid}>
                                <TableRow className={styles.event} onClick={toggle} selected={open}>
                                    <TableCell>
                                        <button className={styles.expand} type="button" aria-expanded={open}
                                            id={`toggle-${log.Guid}`} aria-controls={regionId}
                                            aria-label={`Event ${log.TimeStamp ?? log.Guid} · ${level}`}>
                                            <ChevronRightIcon fontSize="small" />
                                            <Timestamp value={log.TimeStamp} />
                                        </button>
                                    </TableCell>
                                    <TableCell><span className={styles.level} data-level={level}>{level}</span></TableCell>
                                    <TableCell><span className={styles.message}>{message}</span></TableCell>
                                    <TableCell title={log.SourceContext ?? undefined}>
                                        <span className={styles.source}>{log.SourceContext?.split('.').at(-1) || '—'}</span>
                                    </TableCell>
                                </TableRow>
                                {open && (
                                    <TableRow className={styles.details}>
                                        <TableCell colSpan={columns.length}>
                                            <LogInspector
                                                summary={log}
                                                onClose={() => {
                                                    setExpanded(undefined)
                                                    document.getElementById(`toggle-${log.Guid}`)?.focus()
                                                }}
                                                onEdit={() => viewer.rememberView(false)}
                                                onFilter={filter => {
                                                    viewer.filterByProperty(filter)
                                                    focusViewer(attributesButton.current)
                                                }}
                                            />
                                        </TableCell>
                                    </TableRow>
                                )}
                            </Fragment>
                        )
                    })}
                </TableBody>
            </PaginatedEntityList>
        </section>
    )
}
