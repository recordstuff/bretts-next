import { LogSearchParameters } from './LogSearchParameters'

export const LOG_VIEWER_RETURN_KEY = 'LogViewerReturnV2'

export const timeRanges = {
    all: 'All time',
    '15': 'Last 15 minutes',
    '60': 'Last hour',
    '1440': 'Last 24 hours',
    '10080': 'Last 7 days',
    custom: 'Custom range',
}

export interface LogSearchDefinition extends Required<Omit<LogSearchParameters,
    'Page' | 'PageSize' | 'SnapshotId' | 'Level' | 'AttributeFilters'>> {
    Range: keyof typeof timeRanges
}

export interface SavedLogSearch {
    Guid: string
    Name: string
    Definition: LogSearchDefinition
}

export type NewLogSearch = Omit<SavedLogSearch, 'Guid'>
