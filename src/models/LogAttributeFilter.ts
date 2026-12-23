import { LogFilterOperator, logFilterNeedsValue } from './LogFilterOperator'

export interface LogAttributePath {
    Attribute: string
    Path?: string[]
}

export interface LogAttributeFilter extends LogAttributePath {
    Operator: LogFilterOperator
    Value: string | null
}

export interface LogAttributeGroup {
    MatchAny: boolean
    Filters: LogAttributeFilter[]
}

export const logOperatorLabels: Record<LogFilterOperator, string> = {
    [LogFilterOperator.Exists]: 'exists',
    [LogFilterOperator.DoesNotExist]: 'does not exist',
    [LogFilterOperator.Equals]: 'equals',
    [LogFilterOperator.DoesNotEqual]: 'does not equal',
    [LogFilterOperator.Excludes]: 'excludes value',
    [LogFilterOperator.Contains]: 'contains',
    [LogFilterOperator.DoesNotContain]: 'does not contain',
    [LogFilterOperator.GreaterThan]: '>',
    [LogFilterOperator.GreaterThanOrEqual]: '>=',
    [LogFilterOperator.LessThan]: '<',
    [LogFilterOperator.LessThanOrEqual]: '<=',
}

export function attributePathLabel({ Attribute, Path }: LogAttributePath): string {
    if (!Attribute) return 'Attribute'
    // Preserve literal keys containing dots and brackets, including in the root name.
    return [Attribute, ...(Path ?? [])].map((key, index) => {
        if (index && /^(0|[1-9]\d*)$/.test(key)) return `[${key}]`
        if (!/^[\w$-]+$/.test(key)) return `[${JSON.stringify(key)}]`
        if (index) return `.${key}`
        return key
    }).join('')
}

export function logFilterLabel(filter: LogAttributeFilter): string {
    const label = `${attributePathLabel(filter)} ${logOperatorLabels[filter.Operator]}`
    if (!logFilterNeedsValue(filter.Operator)) return label
    return `${label} ${filter.Value || '…'}`
}

export function removeCondition(groups: LogAttributeGroup[], groupIndex: number, filterIndex: number): LogAttributeGroup[] {
    const next = [...groups]
    const group = groups[groupIndex]
    const Filters = group.Filters.filter((_, index) => index !== filterIndex)
    if (Filters.length) next[groupIndex] = { ...group, Filters }
    else next.splice(groupIndex, 1)
    return next
}
