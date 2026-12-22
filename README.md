# React NextJS Demo

Currently:
* React:      19.2.8
* React DOM:  19.2.8
* Next.js:    16.3.4
* MUI:        9.4.0

This project was originally based on this [Deprecated Create-React-App](https://github.com/recordstuff/bretts-app).

This project currently hits a [.Net 10 Core API backend](https://github.com/recordstuff/bretts-services).

See it hosted at [NextJS Demo](https://nextjs.brettdrake.org).


## Log Viewer

Open **Log** as an administrator. Search matches messages, templates, exceptions and event JSON. Select multiple levels to include any of them. Every attribute condition must match. Custom dates use your browser's time zone and include the entire final minute.

The viewer shows 50 events per page. Paging and sorting use the same upper log ID until you change filters or refresh. Refresh returns to the first page. Optional 15-second refresh pauses when a row is expanded, you leave page one, the tab is hidden or a request fails. Click a row or press Enter on its timestamp to read the full message. **Edit Log** opens the existing editor.

### Shared list controls

`PaginatedEntityList` takes `filters`, `paginationResult`, `setPage` and table children. Supply `addHref` and `addLabel` together for the standard Add action, or put your actions in the filter toolbar. Set `loading` for inline progress and `columnCount` for a full-width status row. Customize that row with `emptyMessage` and apply column widths with `tableClassName`. The shared `Paginator` follows the returned page and hides when the page count is zero.
