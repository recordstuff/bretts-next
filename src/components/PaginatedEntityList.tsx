import AddIcon from '@mui/icons-material/Add'
import { IconButton, LinearProgress, Paper, Table, TableBody, TableCell, TableContainer, TableRow, Typography } from '@mui/material'
import { Dispatch, ReactElement, ReactNode, SetStateAction } from 'react'
import { PaginationResult } from '@/models/PaginationResult'
import Paginator from '@/components/Paginator'
import Link from 'next/link'
import styles from './PaginatedEntityList.module.css'

interface PaginatedEntityListProps<TEntity extends object> {
    addHref?: string
    addLabel?: string
    children: ReactNode
    columnCount?: number
    emptyMessage?: ReactNode
    filters: ReactNode
    loading?: boolean
    paginationResult: PaginationResult<TEntity>
    setPage: Dispatch<SetStateAction<number>>
    tableClassName?: string
}

const PaginatedEntityList = <TEntity extends object>({
    addHref,
    addLabel,
    children,
    columnCount,
    emptyMessage = 'No results found.',
    filters,
    loading = false,
    paginationResult,
    setPage,
    tableClassName,
}: PaginatedEntityListProps<TEntity>): ReactElement => {
    let status = emptyMessage
    if (loading) {
        status = 'Loading results…'
    }

    return (
        <>
            {addHref && addLabel && (
                <div className={styles.addLink}>
                    <IconButton component={Link} href={addHref} aria-label={addLabel}>
                        <AddIcon />
                        <Typography variant="body2">{addLabel}</Typography>
                    </IconButton>
                </div>
            )}
            <div className={styles.content}>
                {filters}
                <div className={styles.results}>
                    {loading && (
                        <div className={styles.progress}>
                            <LinearProgress aria-label="Loading results" />
                        </div>
                    )}
                    <TableContainer component={Paper}>
                        <Table className={tableClassName} aria-busy={loading}>
                            {children}
                            {columnCount !== undefined && paginationResult.Items.length === 0 && (
                                <TableBody>
                                    <TableRow>
                                        <TableCell align="center" colSpan={columnCount}>
                                            <div role="status" className={styles.status}>{status}</div>
                                        </TableCell>
                                    </TableRow>
                                </TableBody>
                            )}
                        </Table>
                    </TableContainer>
                </div>
                <Paginator paginationResult={paginationResult} setPage={setPage} />
            </div>
        </>
    )
}

export default PaginatedEntityList
