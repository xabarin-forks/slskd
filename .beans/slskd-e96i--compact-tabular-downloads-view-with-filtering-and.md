---
# slskd-e96i
title: Compact tabular downloads view with filtering and bulk actions
status: completed
type: feature
priority: normal
created_at: 2026-04-03T16:05:37Z
updated_at: 2026-04-03T19:15:39Z
---

Redesign the downloads view as a compact, data-dense table with:

- Sortable columns: username, filename, size, speed, progress, state, requested/started/ended time
- Filters: by state (queued, in progress, completed, failed), by username, text search on filename
- Bulk actions: select multiple → retry failed, cancel active, clear completed, remove selected
- Inline progress bar per row
- Auto-refresh via the new TransferHub SignalR events (bg03)

The current view is card-based and doesn't scale well when crate-sync is running dozens of concurrent downloads.

## Summary of Changes

- Created TransferTable.jsx: flat sortable table with filters (state, username, filename text) and bulk actions (retry/cancel/remove with counts)
- Updated Transfers.jsx to use TransferTable instead of card-based TransferGroup layout
- Added createTransferHubConnection to hubFactory.js
- Same component serves both downloads and uploads (retry hidden for uploads)
