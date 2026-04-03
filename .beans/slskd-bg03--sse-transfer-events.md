---
# slskd-bg03
title: SSE/WebSocket endpoint for real-time transfer events
status: completed
type: task
priority: normal
created_at: 2026-04-02T00:00:00Z
updated_at: 2026-04-03T11:15:07Z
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
