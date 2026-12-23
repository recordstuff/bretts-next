import { LogAttributeFilter } from '@/models/LogAttributeFilter'
import { LogFilterOperator } from '@/models/LogFilterOperator'

type Fields = Record<string, unknown>

// OPENJSON compares the original number text, including trailing zeros and 64-bit IDs.
// Older browsers may not provide the JSON reviver source or rawJSON.
const json = JSON as JSON & {
    rawJSON?: (source: string) => { rawJSON: string }
    isRawJSON?: (value: unknown) => value is { rawJSON: string }
}

function preserveNumber(_key: string, value: unknown, context?: { source?: string }) {
    if (typeof value === 'number' && context?.source && json.rawJSON) {
        return json.rawJSON(context.source)
    }
    return value
}

export function isContainer(value: unknown): value is Fields | unknown[] {
    return typeof value === 'object' && value !== null && !json.isRawJSON?.(value)
}

export function propertyText(value: unknown): string {
    if (typeof value === 'string') return value
    if (json.isRawJSON?.(value)) return value.rawJSON
    if (isContainer(value)) return JSON.stringify(value, null, 2)
    return String(value)
}

const envelope = new Set(['Timestamp', 'TimeStamp', 'Level', 'Message', 'MessageTemplate', 'RenderedMessage', 'Exception'])

export function readLogEvent(raw: string | null) {
    const fields = new Map<string, unknown>()
    if (!raw?.trim()) return { fields, formatted: '', invalid: false }
    try {
        const event: unknown = JSON.parse(raw, preserveNumber)
        if (isContainer(event) && !Array.isArray(event)) {
            const properties = event.Properties
            const structured = isContainer(properties) && !Array.isArray(properties)
            for (const [key, value] of Object.entries(event)) {
                if (envelope.has(key) || key.startsWith('@') || (structured && key === 'Properties')) continue
                fields.set(key, value)
            }
            if (structured) {
                // The service gives Serilog properties precedence over legacy root fields.
                for (const [key, value] of Object.entries(properties)) fields.set(key, value)
            }
        }
        return { fields, formatted: JSON.stringify(event, null, 2), invalid: false }
    }
    catch {
        return { fields, formatted: raw, invalid: true }
    }
}

export function propertyFilter(name: string, value: unknown): LogAttributeFilter | undefined {
    if (!name.trim() || name.startsWith('@')) return
    if (value === null || isContainer(value) || !propertyText(value).trim()
        || (typeof value === 'number' && !Number.isSafeInteger(value))) {
        return { Attribute: name, Operator: LogFilterOperator.Exists, Value: null }
    }
    return { Attribute: name, Operator: LogFilterOperator.Equals, Value: propertyText(value) }
}
