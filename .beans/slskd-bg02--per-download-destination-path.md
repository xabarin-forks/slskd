---
# slskd-bg02
title: Add per-download destination path to API
status: completed
type: task
priority: high
created_at: 2026-04-02T00:00:00Z
updated_at: 2026-04-02T00:00:00Z
---

## Description

Add an optional `destination` field to `POST /api/v0/transfers/downloads/{username}` that specifies where the downloaded file should be saved on disk. Currently slskd always mirrors the remote user's folder structure, making it unpredictable for API consumers.

## Related

- GitHub issue #1584: https://github.com/slskd/slskd/issues/1584

## Motivation

External tools (like crate-sync) that automate downloads need to find the file after completion. Without a destination path, they must recursively search the download directory — fragile and slow.

## Proposed API change

```
POST /api/v0/transfers/downloads/{username}

Current body: [{ filename, size }]
Proposed body: [{ filename, size, destination? }]
```

When `destination` is set:
- Save the file to `<destination>/<filename>` (last segment of filename only)
- Skip the default remote-path-mirroring subfolder structure
- Create the destination directory if it doesn't exist

## Key Files

- `src/slskd/Transfers/TransferService.cs` — download initiation
- `src/slskd/Transfers/API/Controllers/TransfersController.cs` — API endpoint

## Summary of Changes

- Added optional `Destination` property to `QueueDownloadRequest` DTO
- Added `Destination` property to the `Transfer` entity (persisted to DB)
- Threaded `Destination` through `IDownloadService.EnqueueAsync` interface and implementation via the file tuple
- Updated `DownloadAsync` completion logic: when `Destination` is set, files are saved to `<destination>/<filename>` (last path segment only), skipping the default remote-path-mirroring structure
- Added path traversal validation in `TransfersController.EnqueueAsync`: destination must resolve within the configured downloads directory
- Updated `Application.cs` re-enqueue logic to preserve destination on resumable downloads
