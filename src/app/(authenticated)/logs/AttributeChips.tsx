import { Chip } from '@mui/material'
import { Fragment } from 'react'
import { logFilterLabel, removeCondition } from '@/models/LogAttributeFilter'
import { useLogSearch } from './useLogSearch'
import styles from './logs.module.css'

function joinLabel(any: boolean) {
    if (any) return 'OR'
    return 'AND'
}

export default function AttributeChips({ viewer }: { viewer: ReturnType<typeof useLogSearch> }) {
    const { groups, matchAnyGroup } = viewer.filters
    if (!groups.length) return null

    function remove(groupIndex: number, filterIndex: number) {
        const remaining = removeCondition(groups, groupIndex, filterIndex)
        viewer.changeFilters({ groups: remaining, matchAnyGroup: matchAnyGroup && remaining.length > 1 })
    }

    return (
        <div className={styles.conditions} aria-label="Active attribute filters" role="group">
            {groups.map((group, groupIndex) => (
                <Fragment key={groupIndex}>
                    {groupIndex > 0 && <strong>{joinLabel(matchAnyGroup)}</strong>}
                    <div className={styles.conditionGroup}>
                        {group.Filters.map((filter, index) => {
                            const label = logFilterLabel(filter)
                            return (
                                <Fragment key={index}>
                                    {index > 0 && <span>{joinLabel(group.MatchAny)}</span>}
                                    <Chip size="small" label={label} title={label} variant="outlined"
                                        onClick={() => viewer.setAttributesOpen(true)}
                                        onDelete={() => remove(groupIndex, index)} />
                                </Fragment>
                            )
                        })}
                    </div>
                </Fragment>
            ))}
        </div>
    )
}
