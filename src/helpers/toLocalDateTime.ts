export const toLocalDateTime = (value: string | null): string => {
    if (value === null || value.length === 0) {
        return ''
    }

    const date = new Date(value)
    date.setTime(date.getTime() - date.getTimezoneOffset() * 60000)
    return date.toISOString().slice(0, 16)
}
