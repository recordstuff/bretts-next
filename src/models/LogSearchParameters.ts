import { LogAttributeFilter, LogAttributeGroup } from './LogAttributeFilter'
import { LogEventLevel } from './LogEventLevel'
import { LogsSortColumn } from './LogsSortColumn'
import { LogSummary } from './LogSummary'
import { PaginationResult } from './PaginationResult'
import { SortDirection } from './SortDirection'

export interface LogSearchParameters {
    Page: number
    PageSize: number
    SnapshotId?: number
    SearchText: string | null
    From: string | null
    To: string | null
    Level: LogEventLevel | null
    Levels?: LogEventLevel[]
    SortColumn: LogsSortColumn
    SortDirection: SortDirection
    AttributeFilters: LogAttributeFilter[]
    AttributeGroups?: LogAttributeGroup[]
    MatchAnyGroup?: boolean
}

export interface LogSearchResult extends PaginationResult<LogSummary> {
    SnapshotId?: number
}
