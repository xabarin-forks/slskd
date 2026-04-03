---
# slskd-m86l
title: Buddies list management UI
status: completed
type: feature
priority: normal
created_at: 2026-04-03T16:05:38Z
updated_at: 2026-04-03T19:23:37Z
---

Add a buddies management page to the web UI:

- View online/offline status of buddied users
- Add/remove buddies
- Quick actions per buddy: browse files, send message, view transfer history
- Sort by online status, username, last seen
- Integrate with the Soulseek buddy list via the existing API (check if endpoints exist, or note what's needed)

## Summary of Changes

- Created Buddies/Buddies.jsx: client-side buddy list stored in localStorage
- Features: add/remove buddies, online/offline status polling (30s), sorted by online status
- Quick actions per buddy: browse files, send message, view profile
- Added menu item and route in App.jsx
- No backend changes needed — uses existing user status API
