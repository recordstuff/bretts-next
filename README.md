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

The viewer shows 50 events per page. Paging and sorting use the same upper log ID until you change filters or refresh. Refresh returns to the first page. Optional 15-second refresh pauses when a row is expanded, you leave page one, the tab is hidden or a request fails.

### Inspect an event

Click a row or press Enter on its timestamp. The inspector loads details only for the expanded event. Expand objects and arrays to inspect their contents. **Event JSON** formats the payload for reading and its copy button preserves the original text. The row shows local time and the inspector shows UTC.

Use the filter icon to match a property value and return to page one. This keeps your other search criteria and opens **Attributes** so you can adjust the condition. Null, blank and complex values offer an existence check. The API supports direct Serilog properties and legacy root fields. Children inside objects and arrays can be copied, but have no separate filter.

Press Escape inside the inspector or use its close button to return to the timestamp. **Edit Log** opens the separate editor.

### Shared list controls

`PaginatedEntityList` takes `filters`, `paginationResult`, `setPage` and table children. Supply `addHref` and `addLabel` together for the standard Add action, or put your actions in the filter toolbar. Set `loading` for inline progress and `columnCount` for a full-width status row. Customize that row with `emptyMessage` and apply column widths with `tableClassName`. The shared `Paginator` follows the returned page and hides when the page count is zero.
