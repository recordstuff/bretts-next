'use client'

import AddIcon from '@mui/icons-material/Add'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import CloseIcon from '@mui/icons-material/Close'
import { Autocomplete, Button, IconButton, MenuItem, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { logClient } from '@/clients/LogClient'
import { attributePathLabel, LogAttributeFilter, LogAttributeGroup, logOperatorLabels, removeCondition } from '@/models/LogAttributeFilter'
import { LogFilterOperator, logFilterNeedsValue } from '@/models/LogFilterOperator'
import styles from './LogAttributeFilters.module.css'

interface LogAttributeFiltersProps {
    groups: LogAttributeGroup[]
    matchAnyGroup: boolean
    onChange: (groups: LogAttributeGroup[], matchAnyGroup: boolean) => void
}

interface ConditionProps {
    filter: LogAttributeFilter
    onChange: (filter: LogAttributeFilter) => void
}

const labels = { attribute: 'Attribute', child: 'Child key or index', value: 'Value' }

function Suggestions({ kind, filter, onChange }: ConditionProps & { kind: keyof typeof labels }) {
    const { Attribute, Path, Value } = filter
    const [open, setOpen] = useState(false)
    const [child, setChild] = useState('')
    const isValue = kind === 'value'
    let text = ''
    if (kind === 'child') text = child
    if (isValue) text = Value ?? ''

    const query = useMemo(() => {
        if (!open || text.length > 4000 || (kind !== 'attribute' && !Attribute)) return
        return { Attribute, Path, SearchText: text || undefined }
    }, [open, kind, Attribute, Path, text])
    const [result, setResult] = useState<{ query: typeof query, options: string[], error?: string }>()

    useEffect(() => {
        if (!query) return
        const controller = new AbortController()
        const { signal } = controller
        const load = async () => {
            try {
                let options: string[]
                if (kind === 'attribute') options = await logClient.getAttributes(signal)
                else if (kind === 'child') options = await logClient.getChildren(query, signal)
                else options = await logClient.getValues(query, signal)
                if (!signal.aborted) setResult({ query, options })
            }
            catch {
                if (!signal.aborted) setResult({ query, options: [], error: 'Suggestions unavailable. Reopen to retry.' })
            }
        }
        let delay = 0
        if (text) delay = 250
        const timer = window.setTimeout(load, delay)
        return () => {
            window.clearTimeout(timer)
            controller.abort()
        }
    }, [query, kind, text])

    const select = (value: string | null) => {
        if (isValue) onChange({ ...filter, Value: value })
        else if (kind === 'attribute') onChange({ ...filter, Attribute: value ?? '', Path: [] })
        else if (value) onChange({ ...filter, Path: [...(Path ?? []), value] })
    }
    let selected: string | null = null
    let inputValue: string | undefined = text
    let filterOptions: ((options: string[]) => string[]) | undefined = options => options
    let noOptions = 'No child keys or indexes'
    if (kind === 'attribute') {
        selected = Attribute || null
        inputValue = undefined
        filterOptions = undefined
        noOptions = 'No matching attributes'
    }
    if (isValue) selected = Value
    let current: typeof result
    if (query && result?.query === query) current = result

    return (
        <Autocomplete
            className={styles.field}
            size="small"
            freeSolo={isValue}
            forcePopupIcon
            value={selected}
            inputValue={inputValue}
            options={current?.options ?? []}
            loading={!!query && !current}
            filterOptions={filterOptions}
            noOptionsText={current?.error || noOptions}
            onOpen={() => setOpen(true)}
            onClose={() => { setOpen(false); setChild('') }}
            onInputChange={(_, value, reason) => {
                if (kind === 'child' && reason !== 'selectOption') setChild(value)
                if (isValue && reason === 'input' && value) select(value)
            }}
            onChange={(_, value) => select(value)}
            renderInput={params => (
                <TextField {...params} label={labels[kind]} helperText={isValue && current?.error} />
            )}
        />
    )
}

function Condition({ filter, onChange, onRemove }: ConditionProps & { onRemove: () => void }) {
    const path = filter.Path ?? []
    const setOperator = (operator: LogFilterOperator) => {
        let value = filter.Value
        if (!logFilterNeedsValue(operator)) value = null
        onChange({ ...filter, Operator: operator, Value: value })
    }
    return (
        <div className={styles.condition}>
            {path.length > 0 && (
                <div className={styles.path}>
                    <code>{attributePathLabel(filter)}</code>
                    <Button size="small" startIcon={<ArrowUpwardIcon />} onClick={() => onChange({ ...filter, Path: path.slice(0, -1) })}>
                        Up one level
                    </Button>
                </div>
            )}
            <Suggestions kind="attribute" filter={filter} onChange={onChange} />
            {filter.Attribute && path.length < 16 && <Suggestions kind="child" filter={filter} onChange={onChange} />}
            <TextField
                className={styles.operator} size="small" select label="Operator" value={filter.Operator}
                onChange={event => setOperator(event.target.value as LogFilterOperator)}
            >
                {Object.entries(logOperatorLabels).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
            </TextField>
            {logFilterNeedsValue(filter.Operator) && <Suggestions kind="value" filter={filter} onChange={onChange} />}
            <IconButton size="small" aria-label={`Remove condition for ${attributePathLabel(filter)}`} onClick={onRemove}>
                <CloseIcon fontSize="small" />
            </IconButton>
        </div>
    )
}

function Match({ label, any, onChange }: { label: string, any: boolean, onChange: (value: boolean) => void }) {
    return (
        <div className={styles.match}>
            {label}
            <ToggleButtonGroup
                exclusive size="small" aria-label={label} value={any}
                onChange={(_, value) => { if (value !== null) onChange(value) }}
            >
                <ToggleButton value={false}>All (AND)</ToggleButton>
                <ToggleButton value={true}>Any (OR)</ToggleButton>
            </ToggleButtonGroup>
        </div>
    )
}

function newCondition(): LogAttributeFilter {
    return { Attribute: '', Operator: LogFilterOperator.Exists, Value: null }
}

export default function LogAttributeFilters({ groups, matchAnyGroup, onChange }: LogAttributeFiltersProps) {
    const full = groups.reduce((total, group) => total + group.Filters.length, 0) >= 64
    const addGroup = () => onChange([...groups, { MatchAny: false, Filters: [newCondition()] }], matchAnyGroup)
    if (!groups.length) return <Button className={styles.add} size="small" startIcon={<AddIcon />} onClick={addGroup}>Add condition</Button>

    return (
        <div className={styles.editor}>
            {groups.length > 1 && <Match label="Match groups" any={matchAnyGroup} onChange={any => onChange(groups, any)} />}
            {groups.map((group, index) => {
                const remove = (position?: number) => {
                    let remaining: LogAttributeGroup[]
                    if (position === undefined) remaining = groups.filter((_, i) => i !== index)
                    else remaining = removeCondition(groups, index, position)
                    onChange(remaining, matchAnyGroup && remaining.length > 1)
                }
                const update = (changes: Partial<LogAttributeGroup>) => {
                    const next = [...groups]
                    next[index] = { ...group, ...changes }
                    onChange(next, matchAnyGroup)
                }
                const changeFilter = (position: number, filter: LogAttributeFilter) => {
                    const filters = [...group.Filters]
                    filters[position] = filter
                    update({ Filters: filters })
                }
                return (
                    <section key={index} className={styles.group} aria-label={`Group ${index + 1}`}>
                        <div className={styles.header}>
                            <strong>Group {index + 1}</strong>
                            {group.Filters.length > 1 && (
                                <Match label="Match conditions" any={group.MatchAny} onChange={MatchAny => update({ MatchAny })} />
                            )}
                            {(groups.length > 1 || group.Filters.length > 1) && <Button size="small" onClick={() => remove()}>Remove group</Button>}
                        </div>
                        {group.Filters.map((filter, position) => (
                            <Condition key={position} filter={filter}
                                onChange={next => changeFilter(position, next)} onRemove={() => remove(position)} />
                        ))}
                        <Button className={styles.add} size="small" startIcon={<AddIcon />} disabled={full}
                            onClick={() => update({ Filters: [...group.Filters, newCondition()] })}>
                            Add condition
                        </Button>
                    </section>
                )
            })}
            <Button className={styles.add} size="small" startIcon={<AddIcon />} onClick={addGroup} disabled={full}>Add group</Button>
            {full && <span role="status">A search can have up to 64 conditions.</span>}
        </div>
    )
}
