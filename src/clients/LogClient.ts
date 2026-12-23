import { HttpClient } from './HttpClient'
import { LogAttributePath } from '@/models/LogAttributeFilter'
import { LogDetail } from '@/models/LogDetail'
import { LogSearchParameters, LogSearchResult } from '@/models/LogSearchParameters'
import { LogNew } from '@/models/LogNew'

interface AttributeQuery extends LogAttributePath {
    SearchText?: string
}

class LogClient extends HttpClient {
    constructor() {
        super('log')
    }

    public getLogs(searchParameters: LogSearchParameters, signal?: AbortSignal): Promise<LogSearchResult> {
        return this.post<LogSearchParameters, LogSearchResult>('logs', searchParameters, signal)
    }

    public getAttributes(signal?: AbortSignal): Promise<string[]> {
        return this.get<string[]>('attributes', null, signal)
    }

    public getValues(query: AttributeQuery, signal?: AbortSignal): Promise<string[]> {
        return this.post<AttributeQuery, string[]>('values', query, signal)
    }

    public getChildren(query: AttributeQuery, signal?: AbortSignal): Promise<string[]> {
        return this.post<AttributeQuery, string[]>('children', query, signal)
    }

    public getLog(guid: string, signal?: AbortSignal): Promise<LogDetail> {
        return this.get<LogDetail>(`log/${guid}`, null, signal)
    }

    public insertLog(log: LogNew): Promise<LogDetail> {
        return this.post<LogNew, LogDetail>('insert', log)
    }

    public updateLog(log: LogDetail): Promise<LogDetail> {
        return this.post<LogDetail, LogDetail>('update', log)
    }

    public deleteLog(guid: string): Promise<boolean> {
        return this.delete(`delete/${guid}`)
    }
}

export const logClient = new LogClient()
