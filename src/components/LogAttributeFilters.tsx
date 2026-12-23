'use client'

import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import { logClient } from '@/clients/LogClient'
import { Alert, Autocomplete, Box, Button, LinearProgress, FormControl, IconButton, InputLabel, MenuItem, Select, SelectChangeEvent, TextField } from '@mui/material'
import { LogAttributeFilter } from '@/models/LogAttributeFilter'
import { LogFilterOperator, logFilterNeedsValue } from '@/models/LogFilterOperator'
import { FC, useEffect, useId, useState } from 'react'

const OPERATORS = [
    { label: 'exists', value: LogFilterOperator.Exists },
    { label: 'does not exist', value: LogFilterOperator.DoesNotExist },
    { label: 'equals', value: LogFilterOperator.Equals },
    { label: 'does not equal', value: LogFilterOperator.DoesNotEqual },
    { label: 'contains', value: LogFilterOperator.Contains },
    { label: 'does not contain', value: LogFilterOperator.DoesNotContain },
    { label: '>', value: LogFilterOperator.GreaterThan },
    { label: '>=', value: LogFilterOperator.GreaterThanOrEqual },
    { label: '<', value: LogFilterOperator.LessThan },
    { label: '<=', value: LogFilterOperator.LessThanOrEqual },
] as const

interface LogAttributeFiltersProps {
    filters: LogAttributeFilter[]
    onChange: (filters: LogAttributeFilter[]) => void
}

const LogAttributeFilters: FC<LogAttributeFiltersProps> = ({ filters, onChange }) => {
    const [names, setNames] = useState<string[]>()
    const [failed, setFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)
    useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        logClient.getAttributes(signal)
            .then(names => { if (!signal.aborted) setNames(names) })
            .catch(() => { if (!signal.aborted) setFailed(true) })
        return () => controller.abort()
    }, [attempt])
    const operatorLabelId = useId()
    const retry = () => {
        setFailed(false)
        setAttempt(attempt + 1)
    }
    // Keep active conditions editable even if the list of available names fails to load.
    const attributes = Array.from(new Set([...(names ?? []), ...filters.map(filter => filter.Attribute).filter(Boolean)]))

    const addFilter = (): void => {
        if (attributes.length === 0) {
            return
        }

        onChange([
            ...filters,
            { Attribute: '', Operator: LogFilterOperator.Exists, Value: null },
        ])
    }

    const updateFilter = (index: number, updatedFilter: LogAttributeFilter): void => {
        onChange(filters.map((filter, filterIndex) => {
            if (filterIndex === index) {
                return updatedFilter
            }

            return filter
        }))
    }

    const removeFilter = (index: number): void => {
        onChange(filters.filter((_filter, filterIndex) => filterIndex !== index))
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {failed && <Alert severity="warning" action={<Button onClick={retry}>Retry</Button>}>Could not load attribute names.</Alert>}
            {!failed && !names && <LinearProgress aria-label="Loading attributes" />}
            {names?.length === 0 && !filters.length && <Alert severity="info">No structured attributes found.</Alert>}
            {filters.map((filter, index) => (
                <Box
                    key={index}
                    sx={{ alignItems: 'center', display: 'flex', gap: 1, flexWrap: 'wrap' }}
                >
                    <Autocomplete
                        size="small"
                        sx={{ flex: '2 1 12rem', minWidth: 0 }}
                        options={attributes}
                        value={filter.Attribute || null}
                        onChange={(_, value) => updateFilter(index, { ...filter, Attribute: value ?? '' })}
                        renderInput={params => <TextField {...params} label="Attribute" />}
                    />
                    <FormControl size="small" sx={{ flex: '1 1 10rem', minWidth: 0 }}>
                        <InputLabel id={`${operatorLabelId}-${index}`}>Operator</InputLabel>
                        <Select
                            label="Operator"
                            labelId={`${operatorLabelId}-${index}`}
                            onChange={(event: SelectChangeEvent) => {
                                const operator = event.target.value as LogFilterOperator
                                let value = filter.Value
                                if (!logFilterNeedsValue(operator)) {
                                    value = null
                                }
                                updateFilter(index, { ...filter, Operator: operator, Value: value })
                            }}
                            value={`${filter.Operator}`}
                        >
                            {OPERATORS.map(operator => (
                                <MenuItem key={operator.value} value={`${operator.value}`}>{operator.label}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    {logFilterNeedsValue(filter.Operator) && (
                        <TextField
                            size="small"
                            sx={{ flex: '2 1 10rem', minWidth: 0 }}
                            label="Value"
                            onChange={event => updateFilter(index, { ...filter, Value: event.target.value })}
                            value={filter.Value ?? ''}
                        />
                    )}
                    <IconButton aria-label="Remove attribute filter" onClick={() => removeFilter(index)}>
                        <DeleteIcon />
                    </IconButton>
                </Box>
            ))}
            <Button disabled={attributes.length === 0} onClick={addFilter} startIcon={<AddIcon />} sx={{ alignSelf: 'flex-start' }}>
                Add attribute filter
            </Button>
        </Box>
    )
}

export default LogAttributeFilters
