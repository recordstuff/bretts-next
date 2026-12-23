import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder'
import BookmarksOutlinedIcon from '@mui/icons-material/BookmarksOutlined'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, List, ListItemButton, ListItemText, TextField, Typography } from '@mui/material'
import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { logSearchClient } from '@/clients/LogSearchClient'
import { useAppSnackbar } from '@/components/AppSnackbarProvider'
import YesNoDialog from '@/components/YesNoDialog'
import { AppSnackbarSeverity } from '@/models/AppSnackbarState'
import { getLogEventLevelName } from '@/models/LogEventLevel'
import { SavedLogSearch, timeRanges } from '@/models/SavedLogSearch'
import { useLogSearch } from './useLogSearch'
import styles from './logs.module.css'

type Viewer = ReturnType<typeof useLogSearch>

function errorMessage(error: unknown) {
    if (isAxiosError(error)) {
        if (error.response?.status === 409) return 'You already have a search with this name.'
        if (error.response?.status === 404) return 'This saved search is no longer available.'
        if (error.response?.status === 400 && typeof error.response.data === 'string') return error.response.data
    }
    return 'Could not reach your saved searches. Please try again.'
}

function SearchList({ load }: { load: (search: SavedLogSearch) => void }) {
    const [items, setItems] = useState<SavedLogSearch[]>()
    const [error, setError] = useState('')
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        logSearchClient.list(signal)
            .then(searches => { if (!signal.aborted) setItems(searches) })
            .catch(error => { if (!signal.aborted) setError(errorMessage(error)) })
        return () => controller.abort()
    }, [attempt])

    if (error) {
        const retry = () => { setError(''); setAttempt(attempt + 1) }
        return <Alert severity="warning" action={<Button onClick={retry}>Retry</Button>}>{error}</Alert>
    }
    if (!items) return <LinearProgress aria-label="Loading saved searches" />
    if (!items.length) return <Typography>Use Save Search to keep your current filters and sort order.</Typography>

    return (
        <List disablePadding>
            {items.map(item => {
                const { Range, Levels, SearchText, AttributeGroups } = item.Definition
                const parts = [timeRanges[Range]]
                if (Levels.length) parts.push(Levels.map(getLogEventLevelName).join(', '))
                if (SearchText) parts.push(SearchText)
                const count = AttributeGroups.flatMap(group => group.Filters).length
                if (count === 1) parts.push('1 condition')
                if (count > 1) parts.push(`${count} conditions`)
                return (
                    <ListItemButton key={item.Guid} onClick={() => load(item)} divider>
                        <ListItemText primary={item.Name} secondary={parts.join(' · ')} className={styles.savedItem} />
                    </ListItemButton>
                )
            })}
        </List>
    )
}

function SaveDialog({ viewer, close }: { viewer: Viewer, close: () => void }) {
    const { saved } = viewer
    const [name, setName] = useState(saved?.Name ?? '')
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const [confirm, setConfirm] = useState(false)
    const { showSnackbar } = useAppSnackbar()

    async function submit(action: 'insert' | 'update' | 'delete') {
        if (busy) return
        setBusy(true)
        setError('')
        try {
            let message = 'Search saved.'
            if (action === 'delete' && saved) {
                await logSearchClient.remove(saved.Guid)
                viewer.setSaved(undefined)
                message = 'Saved search deleted. Your current filters are still active.'
            }
            else {
                const input = { Name: name.trim(), Definition: viewer.definition() }
                let result
                if (action === 'update' && saved) {
                    result = await logSearchClient.update({ ...input, Guid: saved.Guid })
                }
                else {
                    result = await logSearchClient.insert(input)
                }
                viewer.setSaved({ Guid: result.Guid, Name: result.Name })
            }
            showSnackbar(message, AppSnackbarSeverity.Success)
            close()
        }
        catch (error) {
            setError(errorMessage(error))
            setBusy(false)
        }
    }

    function save() {
        if (saved) void submit('update')
        else void submit('insert')
    }

    let title = 'Save Search'
    let primaryLabel = 'Save'
    if (saved) {
        title = 'Edit Saved Search'
        primaryLabel = 'Update'
    }
    const canSave = !busy && !!name.trim() && !viewer.validation
    return (
        <>
            <Dialog open fullWidth maxWidth="sm" aria-labelledby="save-search-title" onClose={() => { if (!busy) close() }}>
                <DialogTitle id="save-search-title">{title}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">Only you can access this search. It includes your current filters and sort order.</Typography>
                    <TextField autoFocus fullWidth margin="normal" label="Search name" value={name}
                        slotProps={{ htmlInput: { maxLength: 100 } }} disabled={busy}
                        onChange={event => { setName(event.target.value); setError('') }}
                        onKeyDown={event => {
                            if (event.key === 'Enter' && canSave) save()
                        }} />
                    {error && <Alert severity="error">{error}</Alert>}
                    {busy && <LinearProgress aria-label="Saving changes" />}
                </DialogContent>
                <DialogActions className={styles.dialogActions}>
                    {saved && <Button color="error" disabled={busy} onClick={() => setConfirm(true)}>Delete</Button>}
                    <Button disabled={busy} onClick={close}>Cancel</Button>
                    {saved && (
                        <Button disabled={!canSave || name.trim() === saved.Name} onClick={() => submit('insert')}>Save as New</Button>
                    )}
                    <Button variant="contained" disabled={!canSave} onClick={save}>{primaryLabel}</Button>
                </DialogActions>
            </Dialog>
            <YesNoDialog open={confirm} question={`Delete the saved search “${saved?.Name}”?`}
                onNo={() => setConfirm(false)} onYes={() => { setConfirm(false); void submit('delete') }} />
        </>
    )
}

export default function SavedSearches({ viewer }: { viewer: Viewer }) {
    const [dialog, setDialog] = useState<'list' | 'save'>()
    const close = () => setDialog(undefined)
    let actionLabel = 'Save Search'
    if (viewer.saved) actionLabel = 'Edit Saved Search'

    return (
        <>
            <Button size="small" startIcon={<BookmarksOutlinedIcon />} onClick={() => setDialog('list')}>Saved Searches</Button>
            <Button size="small" startIcon={<BookmarkBorderIcon />} disabled={!!viewer.validation}
                onClick={() => setDialog('save')}>{actionLabel}</Button>
            <Dialog open={dialog === 'list'} fullWidth maxWidth="sm" aria-labelledby="saved-searches-title" onClose={close}>
                <DialogTitle id="saved-searches-title">Saved Searches</DialogTitle>
                <DialogContent dividers>
                    <SearchList load={item => { viewer.loadSearch(item); close() }} />
                </DialogContent>
                <DialogActions><Button onClick={close}>Cancel</Button></DialogActions>
            </Dialog>
            {dialog === 'save' && <SaveDialog viewer={viewer} close={close} />}
        </>
    )
}
