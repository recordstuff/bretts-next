import AccessTimeIcon from '@mui/icons-material/AccessTime'
import AddIcon from '@mui/icons-material/Add'
import ClearIcon from '@mui/icons-material/Clear'
import FilterListIcon from '@mui/icons-material/FilterList'
import RefreshIcon from '@mui/icons-material/Refresh'
import SearchIcon from '@mui/icons-material/Search'
import { Alert, Button, FormControlLabel, IconButton, InputAdornment, MenuItem, Switch, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import Link from 'next/link'
import { RefObject } from 'react'
import LogAttributeFilters from '@/components/LogAttributeFilters'
import { LOG_EVENT_LEVEL_OPTIONS, LogEventLevel } from '@/models/LogEventLevel'
import { timeRanges } from '@/models/SavedLogSearch'
import AttributeChips from './AttributeChips'
import SavedSearches from './SavedSearches'
import { LogFilters, useLogSearch } from './useLogSearch'
import styles from './logs.module.css'

const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone

interface ToolbarProps {
    viewer: ReturnType<typeof useLogSearch>
    attributesButton: RefObject<HTMLButtonElement>
}

export default function LogToolbar({ viewer, attributesButton }: ToolbarProps) {
    const { filters, changeFilters, result, loading, automatic, paused, updated } = viewer
    const { attributesOpen, setAttributesOpen } = viewer
    let status = 'Auto refresh · 15s'
    if (automatic && paused) status = 'Auto refresh paused'
    let count = `${result.ItemCount.toLocaleString()} events`
    if (result.ItemCount === 1) count = '1 event'
    if (loading && !updated) count = 'Loading events…'
    if (viewer.error || viewer.validation) count = ''
    let attributeLabel = 'Attributes'
    const conditions = filters.groups.flatMap(group => group.Filters).length
    if (conditions) attributeLabel = `Attributes (${conditions})`

    return (
        <div className={styles.toolbar}>
            <div className={styles.panel}>
                <div className={styles.searchBar}>
                    <TextField
                        className={styles.search}
                        label="Search logs"
                        placeholder="Search messages and event data"
                        size="small"
                        value={filters.text}
                        onChange={event => changeFilters({ text: event.target.value })}
                        slotProps={{ input: {
                            startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>,
                            endAdornment: filters.text && (
                                <InputAdornment position="end">
                                    <IconButton aria-label="Clear search" size="small" onClick={() => changeFilters({ text: '' })}>
                                        <ClearIcon fontSize="small" />
                                    </IconButton>
                                </InputAdornment>
                            ),
                        } }}
                    />
                    <TextField
                        select label="Time range" size="small"
                        value={filters.range}
                        onChange={event => changeFilters({ range: event.target.value as LogFilters['range'] })}
                        slotProps={{ input: { startAdornment: <InputAdornment position="start"><AccessTimeIcon fontSize="small" /></InputAdornment> } }}
                    >
                        {Object.entries(timeRanges).map(([key, name]) => <MenuItem key={key} value={key}>{name}</MenuItem>)}
                    </TextField>
                    <Button variant="contained" startIcon={<RefreshIcon />} onClick={viewer.refresh} disabled={!!viewer.validation || loading}>
                        Refresh
                    </Button>
                </div>
                {filters.range === 'custom' && (
                    <div className={styles.dates}>
                        <TextField
                            size="small" label="From" type="datetime-local" slotProps={{ inputLabel: { shrink: true } }}
                            value={filters.from} onChange={event => changeFilters({ from: event.target.value })}
                        />
                        <TextField
                            size="small" label="To" type="datetime-local" slotProps={{ inputLabel: { shrink: true } }}
                            value={filters.to} onChange={event => changeFilters({ to: event.target.value })}
                        />
                        <span>{zone}</span>
                    </div>
                )}
                <div className={styles.filters}>
                    <ToggleButtonGroup
                        size="small" aria-label="Severity levels" value={filters.levels}
                        onChange={(_, levels: LogEventLevel[]) => changeFilters({ levels })}
                    >
                        <ToggleButton value="all" selected={!filters.levels.length}
                            onClick={event => { event.preventDefault(); changeFilters({ levels: [] }) }}>
                            All levels
                        </ToggleButton>
                        {LOG_EVENT_LEVEL_OPTIONS.map(({ Name, Value }) => (
                            <ToggleButton key={Value} value={Value} data-level={Name}>
                                <span className={styles.dot} />{Name}
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>
                    <Button size="small" startIcon={<FilterListIcon />}
                        ref={attributesButton} aria-expanded={attributesOpen} onClick={() => setAttributesOpen(!attributesOpen)}>
                        {attributeLabel}
                    </Button>
                    <Button size="small" onClick={viewer.clear}>Clear filters</Button>
                </div>
                {attributesOpen && (
                    <LogAttributeFilters
                        groups={filters.groups}
                        matchAnyGroup={filters.matchAnyGroup}
                        onChange={(groups, matchAnyGroup) => changeFilters({ groups, matchAnyGroup })}
                    />
                )}
                {!attributesOpen && <AttributeChips viewer={viewer} />}
                {viewer.validation && <Alert severity="warning">{viewer.validation}</Alert>}
            </div>
            <div className={styles.status}>
                <strong aria-live="polite">{count}</strong>
                {updated && !viewer.validation && <span>Updated {updated.toLocaleTimeString()}</span>}
                {viewer.saved && <span className={styles.savedName} title={viewer.saved.Name}>{viewer.saved.Name}</span>}
                <div className={styles.actions}>
                    <SavedSearches viewer={viewer} />
                    <FormControlLabel control={
                        <Switch size="small" checked={automatic} onChange={event => viewer.setAutomatic(event.target.checked)} />
                    } label={status} />
                    <Button component={Link} href="/log" onClick={() => viewer.rememberView(true)} size="small" startIcon={<AddIcon />}>Add Log</Button>
                </div>
            </div>
        </div>
    )
}
