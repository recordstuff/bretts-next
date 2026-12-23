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

Open **Log** as an administrator. Search matches messages, templates, exceptions and event JSON. Select multiple levels to include any of them. Custom dates use your browser's time zone and include the entire final minute.

The viewer shows 50 events per page. Paging and sorting use the same upper log ID until you change filters or refresh. Refresh returns to the first page. Optional 15-second refresh pauses when a row is expanded, you leave page one, the tab is hidden or a request fails.

### Inspect an event

Click a row or press Enter on its timestamp. The inspector loads details only for the expanded event. Expand objects and arrays to inspect their contents. **Event JSON** formats the payload for reading and its copy button preserves the original text. The row shows local time and the inspector shows UTC.

Use **Include** or **Exclude** on an event property to narrow your current search. A null, blank or composite value offers an existence check. Excluding a scalar keeps events with no such field. The **does not equal** operator requires a non-null field to compare.

Press Escape inside the inspector or use its close button to return to the timestamp. **Edit Log** opens the separate editor.

### Filter and save searches

Open **Attributes** and add a condition. Select an attribute, then optionally select child keys or zero-based array indexes. The value menu suggests up to 50 recorded values and accepts free text. Select **All (AND)** or **Any (OR)** within each group and between groups. Collapse Attributes to see individual conditions as removable chips. Press Delete on a focused chip to remove it.

**Save Search** stores your filters and sort order privately in SQL Server. **Saved Searches** opens one at page one. Relative time ranges recalculate when you load the search, and fixed dates represent the same instants across time zones. Use **Edit Saved Search** to update, rename, save a copy under a new name, or delete. Changes to active filters do not overwrite a saved search until you choose Update.

Use the corresponding bretts-services API with the AddLogSearches migration. If you signed in before the API added the userGuid claim, sign out and sign back in once to access your searches.

### Shared list controls

`PaginatedEntityList` takes `filters`, `paginationResult`, `setPage` and table children. Supply `addHref` and `addLabel` together for the standard Add action, or put your actions in the filter toolbar. Set `loading` for inline progress and `columnCount` for a full-width status row. Customize that row with `emptyMessage` and apply column widths with `tableClassName`. The shared `Paginator` follows the returned page and hides when the page count is zero.
