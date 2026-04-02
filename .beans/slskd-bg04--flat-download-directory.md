---
# slskd-bg04
title: Option for flat download directory (no remote path mirroring)
status: completed
type: task
priority: normal
created_at: 2026-04-02T00:00:00Z
updated_at: 2026-04-03T00:00:00Z
---

## Description

Add a configuration option to save downloads in a flat directory structure instead of mirroring the remote user's folder hierarchy.

## Current behavior

Remote file `@@share\Music\Artist\Album\track.flac` is saved as:
```
<downloads>/Album/track.flac
```

With collision suffix if duplicate: `track_639091878895823617.flac`

## Proposed config

```yaml
directories:
  downloads: /app/downloads
  flatten_downloads: true  # new option
```

When `flatten_downloads` is true, save as:
```
<downloads>/<username>__<filename>.flac
```

Or simpler: just the filename in a flat dir, with collision suffix as needed.

## Motivation

Predictable file location eliminates the need for recursive search after download. Combined with bg02 (per-download destination), this becomes less critical, but useful as a simpler global option.

## Summary of Changes

- Added `FlattenDownloads` boolean option (default `false`) to `DirectoriesOptions` in `Options.cs`, with CLI argument `--flatten-downloads` and env var `FLATTEN_DOWNLOADS`
- Modified `DownloadService.cs` download completion logic: when `FlattenDownloads` is true, the destination directory is the downloads root folder instead of mirroring the remote path structure. Collision handling (timestamp suffix) is preserved via the existing `MoveFile` method
- Updated `config/slskd.example.yml` to document the new `flatten_downloads` option under `directories`
