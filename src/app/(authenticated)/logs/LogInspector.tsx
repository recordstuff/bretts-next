import CloseIcon from '@mui/icons-material/Close'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined'
import { Alert, Button, IconButton, LinearProgress, Tooltip } from '@mui/material'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { logClient } from '@/clients/LogClient'
import { useAppSnackbar } from '@/components/AppSnackbarProvider'
import { AppSnackbarSeverity } from '@/models/AppSnackbarState'
import { LogAttributeFilter } from '@/models/LogAttributeFilter'
import { LogDetail } from '@/models/LogDetail'
import { LogSummary } from '@/models/LogSummary'
import { isContainer, propertyFilter, propertyText, readLogEvent } from './logEvent'
import styles from './LogInspector.module.css'

type ApplyFilter = (filter: LogAttributeFilter) => void

interface InspectorProps {
    summary: LogSummary
    onClose: () => void
    onEdit: () => void
    onFilter: ApplyFilter
}

function CopyButton({ label, value }: { label: string, value: unknown }) {
    const { showSnackbar } = useAppSnackbar()
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(propertyText(value))
            showSnackbar(`${label} copied.`, AppSnackbarSeverity.Success)
        }
        catch {
            showSnackbar('Clipboard access is unavailable. Select the text and copy it manually.', AppSnackbarSeverity.Warning)
        }
    }

    return (
        <Tooltip title={`Copy ${label}`}>
            <IconButton size="small" aria-label={`Copy ${label}`} onClick={copy}>
                <ContentCopyIcon fontSize="inherit" />
            </IconButton>
        </Tooltip>
    )
}

function PropertyValue({ value }: { value: unknown }) {
    const [open, setOpen] = useState(false)
    if (!isContainer(value)) {
        return <code data-type={typeof value}>{propertyText(value) || '""'}</code>
    }

    const count = Object.keys(value).length
    let description = `Object (${count})`
    if (Array.isArray(value)) description = `Array [${count}]`
    return (
        <details onToggle={event => setOpen(event.currentTarget.open)}>
            <summary>{description}</summary>
            {open && <Properties entries={Object.entries(value)} />}
        </details>
    )
}

function Properties({ entries, onFilter }: { entries: [string, unknown][], onFilter?: ApplyFilter }) {
    return (
        <dl className={styles.properties}>
            {entries.map(([name, value]) => {
                let filter: LogAttributeFilter | undefined
                if (onFilter) filter = propertyFilter(name, value)
                let action = `Filter where ${name} exists`
                if (filter?.Value != null) action = `Filter by ${name} value`
                return (
                    <div key={name}>
                        <dt>{name || '""'}</dt>
                        <dd className={styles.value}><PropertyValue value={value} /></dd>
                        <dd className={styles.tools}>
                            {filter && onFilter && (
                                <Tooltip title={action}>
                                    <IconButton size="small" aria-label={action} onClick={() => onFilter(filter)}>
                                        <FilterAltOutlinedIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            )}
                            <CopyButton label={name} value={value} />
                        </dd>
                    </div>
                )
            })}
        </dl>
    )
}

function EventData({ detail, onFilter }: { detail: LogDetail, onFilter: ApplyFilter }) {
    const { fields, formatted, invalid } = useMemo(() => readLogEvent(detail.LogEvent), [detail.LogEvent])
    return (
        <>
            {detail.Exception && (
                <section className={styles.exception}>
                    <h4>Exception <CopyButton label="exception" value={detail.Exception} /></h4>
                    <pre tabIndex={0}>{detail.Exception.split(/\r?\n/).map((line, index) => (
                        <span key={index} data-frame={/^\s*at\s/.test(line)}>{line}{'\n'}</span>
                    ))}</pre>
                </section>
            )}
            {fields.size > 0 && (
                <section>
                    <h4>Properties <span className={styles.count}>{fields.size}</span></h4>
                    <Properties entries={Array.from(fields)} onFilter={onFilter} />
                </section>
            )}
            {invalid && <Alert severity="warning">This event contains invalid JSON. The original text is available below.</Alert>}
            {formatted && detail.LogEvent && (
                <details className={styles.json}>
                    <summary>Event JSON</summary>
                    <div className={styles.jsonBody}>
                        <CopyButton label="original JSON" value={detail.LogEvent} />
                        <pre tabIndex={0}>{formatted}</pre>
                    </div>
                </details>
            )}
            {!formatted && <span className={styles.note}>No structured event data was recorded.</span>}
        </>
    )
}

export default function LogInspector({ summary, onClose, onEdit, onFilter }: InspectorProps) {
    const [detail, setDetail] = useState<LogDetail>()
    const [error, setError] = useState('')
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        logClient.getLog(summary.Guid, signal)
            .then(entry => { if (!signal.aborted) setDetail(entry) })
            .catch(exception => {
                if (signal.aborted) return
                if (isAxiosError(exception) && exception.response?.status === 404) {
                    setError('This event is no longer available. Refresh the list to see current events.')
                    return
                }
                setError('Could not load the full event.')
            })
        return () => controller.abort()
    }, [summary.Guid, attempt])

    const log = detail ?? summary
    const retry = () => {
        setError('')
        setAttempt(current => current + 1)
    }
    return (
        <section
            id={`event-${summary.Guid}`}
            aria-label="Event details"
            className={styles.inspector}
            onKeyDown={event => { if (event.key === 'Escape') onClose() }}
        >
            <header className={styles.header}>
                <h3>Event Details</h3>
                {detail && <Link className="entity-id-link" href={`/log/${summary.Guid}`} onClick={onEdit}>Edit Log</Link>}
                <IconButton size="small" aria-label="Close event details" onClick={onClose}><CloseIcon fontSize="small" /></IconButton>
            </header>
            <div className={styles.overview}>
                <div className={styles.content}>
                    <section>
                        <h4>Message {log.Message && <CopyButton label="message" value={log.Message} />}</h4>
                        <pre tabIndex={0}>{log.Message || 'No message'}</pre>
                    </section>
                    {detail?.MessageTemplate && (
                        <section>
                            <h4>Message Template <CopyButton label="message template" value={detail.MessageTemplate} /></h4>
                            <pre tabIndex={0}>{detail.MessageTemplate}</pre>
                        </section>
                    )}
                </div>
                <dl className={styles.context}>
                    <div><dt>Source</dt><dd>{log.SourceContext || '—'}</dd></div>
                    <div><dt>Server</dt><dd>{log.ServerName || '—'}</dd></div>
                    <div><dt>Environment</dt><dd>{log.Environment || '—'}</dd></div>
                    <div><dt>Time (UTC)</dt><dd>{log.TimeStamp || '—'}</dd></div>
                    <div><dt>Id</dt><dd>{log.Guid} <CopyButton label="event ID" value={log.Guid} /></dd></div>
                </dl>
            </div>
            {!detail && !error && <LinearProgress aria-label="Loading event details" />}
            {error && <Alert severity="error" action={<Button onClick={retry}>Retry</Button>}>{error}</Alert>}
            {detail && <EventData detail={detail} onFilter={onFilter} />}
        </section>
    )
}
