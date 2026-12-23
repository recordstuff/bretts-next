import { SortDirection } from '@/models/SortDirection'
import { Dispatch, SetStateAction, useState } from 'react'

interface TableSort<TSortColumn> {
    setSort: (column: TSortColumn, direction: SortDirection) => void
    handleSort: (column: TSortColumn) => void
    sortColumn: TSortColumn
    sortDirection: SortDirection
}

export const useTableSort = <TSortColumn>(
    initialSortColumn: TSortColumn,
    setPage: Dispatch<SetStateAction<number>>,
    initialSortDirection: SortDirection = SortDirection.Ascending
): TableSort<TSortColumn> => {
    const [sortColumn, setSortColumn] = useState<TSortColumn>(initialSortColumn)
    const [sortDirection, setSortDirection] = useState<SortDirection>(initialSortDirection)

    const setSort = (column: TSortColumn, direction: SortDirection): void => {
        setSortColumn(column)
        setSortDirection(direction)
        setPage(1)
    }

    const handleSort = (column: TSortColumn): void => {
        let direction = SortDirection.Ascending
        if (column === sortColumn && sortDirection === SortDirection.Ascending) {
            direction = SortDirection.Descending
        }
        setSort(column, direction)
    }

    return { setSort, handleSort, sortColumn, sortDirection }
}
