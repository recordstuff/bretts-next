import { LogAttributeFilter, LogAttributeGroup } from '@/models/LogAttributeFilter'

function sameCondition(a: LogAttributeFilter, b: LogAttributeFilter) {
    return a.Attribute === b.Attribute && a.Operator === b.Operator && a.Value === b.Value
        && JSON.stringify(a.Path ?? []) === JSON.stringify(b.Path ?? [])
}

function requireFilter(group: LogAttributeGroup, filter: LogAttributeFilter) {
    if (group.Filters.some(candidate => sameCondition(candidate, filter))) return group
    return { MatchAny: false, Filters: [...group.Filters, filter] }
}

// An inspector action always narrows the current search, including a union of groups.
export function narrowSearch(groups: LogAttributeGroup[], matchAnyGroup: boolean, filter: LogAttributeFilter) {
    const condition = { MatchAny: false, Filters: [filter] }
    if (!groups.length) return [condition]
    if (matchAnyGroup) {
        // Distribute (A OR B) AND C across the alternatives without changing the existing OR.
        return groups.flatMap(group => {
            if (!group.MatchAny) return [requireFilter(group, filter)]
            return group.Filters.map(item => requireFilter({ MatchAny: false, Filters: [item] }, filter))
        })
    }
    const target = groups.find(group => !group.MatchAny || group.Filters.length === 1)
    if (!target) return [...groups, condition]
    return groups.map(group => {
        if (group === target) return requireFilter(group, filter)
        return group
    })
}
