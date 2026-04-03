---
# slskd-6oqy
title: Compact tabular uploads view with filtering and bulk actions
status: completed
type: feature
priority: normal
created_at: 2026-04-03T16:05:37Z
updated_at: 2026-04-03T19:15:39Z
---

Mirror the downloads table redesign (slskd-yea2) for uploads:

- Sortable columns: username, filename, size, speed, progress, state, time
- Filters: by state, by username, text search on filename
- Bulk actions: select multiple → cancel active, clear completed, remove selected
- Inline progress bar per row
- Auto-refresh via TransferHub SignalR events

Should share components/patterns with the downloads table to keep the UI consistent.

## Summary of Changes

Covered by the same TransferTable component built for slskd-e96i. The Transfers.jsx component passes the direction prop (download/upload) and TransferTable adapts accordingly — retry actions are hidden for uploads, all other features (sort, filter, bulk cancel/remove) work identically.
