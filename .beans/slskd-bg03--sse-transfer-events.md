---
# slskd-bg03
title: SSE/WebSocket endpoint for real-time transfer events
status: completed
type: task
priority: normal
created_at: 2026-04-02T00:00:00Z
updated_at: 2026-04-03T00:00:00Z
---

## Description

Add a real-time event stream (SSE or WebSocket) that emits transfer state changes. This would eliminate the need for polling the transfers API or configuring webhooks for download progress tracking.

## Proposed endpoint

```
GET /api/v0/transfers/events  (SSE)
```

Events:
- `transfer-started`: { username, filename, direction }
- `transfer-progress`: { username, filename, bytesTransferred, percentComplete }
- `transfer-completed`: { username, filename, localPath, size }
- `transfer-failed`: { username, filename, error }

## Motivation

External tools currently have two options to detect download completion:
1. Poll `/api/v0/transfers/downloads` every N seconds (wasteful)
2. Configure webhook/script hooks (requires container config changes)

A native SSE endpoint would be the cleanest integration.

## Note

slskd already has SignalR hubs — this may already be partially available via the hub. Research needed.

## Summary of Changes

- Created `src/slskd/Transfers/API/Hubs/TransferHub.cs` with SignalR hub for real-time transfer events
- Hub broadcasts: ENQUEUED, UPDATE, PROGRESS, COMPLETED, FAILED events
- On client connect, sends LIST with current downloads
- Wired hub broadcasts into `DownloadService.cs` at all state transition points:
  - Enqueued: when transfer record is persisted to database
  - Update: on every Soulseek transfer state change
  - Progress: on throttled progress updates (bytes transferred, speed)
  - Completed: after successful download and file move
  - Failed: on cancellation, timeout, or error
- Registered hub endpoint at `/hub/transfers` in `Program.cs`
- Follows existing SearchHub pattern exactly (auth policy, extension methods, DI injection)
