import { HttpClient } from './HttpClient'
import { NewLogSearch, SavedLogSearch } from '@/models/SavedLogSearch'

class LogSearchClient extends HttpClient {
    constructor() {
        super('logsearch')
    }

    public list(signal: AbortSignal) {
        return this.get<SavedLogSearch[]>('', null, signal)
    }

    public insert(search: NewLogSearch) {
        return this.post<NewLogSearch, SavedLogSearch>('insert', search)
    }

    public update(search: SavedLogSearch) {
        return this.post<SavedLogSearch, SavedLogSearch>('update', search)
    }

    public remove(guid: string) {
        return this.delete<void, boolean>(`delete/${guid}`)
    }
}

export const logSearchClient = new LogSearchClient()
