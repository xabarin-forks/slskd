---
# slskd-yea1
title: Add per-user active download count endpoint
status: completed
type: task
priority: high
created_at: 2026-04-03T15:55:26Z
updated_at: 2026-04-03T15:57:28Z
---

Add GET /api/v0/transfers/downloads/{username}/active/count that returns the number of non-completed downloads for a given user. Helps external tools like crate-sync rate-limit per-user concurrent downloads without maintaining their own state.

## Summary of Changes

Added GET /api/v0/transfers/downloads/{username}/active/count endpoint to TransfersController. Returns { username, count } where count is the number of non-completed downloads for the user. Documented in docs/config.md.
