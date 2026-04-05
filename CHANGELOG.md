# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Buddies list management UI for tracking favorite users
- Compact tabular transfer views with filtering and bulk actions for uploads and downloads
- Per-user active download count API endpoint (`GET /api/v0/transfers/downloads/users/{username}/active`)
- Per-download destination path support in the download API
- `flatten_downloads` option to skip remote path mirroring in download directories
- SignalR hub for real-time transfer events (`/hub/transfers`)
- `.mise.toml` for reproducible dev environments (dotnet 10.0.201, node 18.20.8)

### Changed

- **Frontend migrated to Vite** from CRA/Craco — build time reduced from ~30s to ~3.5s
- **React upgraded from 16.8 to 18** — uses createRoot API, concurrent rendering ready
- **React Router upgraded from v5 to v6** — Routes/element pattern, useNavigate/useParams hooks
- **Full TypeScript migration** of the frontend — all 78 .js/.jsx files converted to .ts/.tsx with typed props, state, and API interfaces
- **yaml upgraded from v1 to v2** (Vite peer dependency)
- Backend migrated from .NET 8 to .NET 10
- Split `Program.cs` (1,691 lines) and `Application.cs` (1,977 lines) into focused partial class files for maintainability

### Fixed

- Concurrent collection modification crash during search finalization — replaced `List<T>` with `ConcurrentBag<T>` and materialized lazy LINQ projection before EF Core serialization
- `DbUpdateConcurrencyException` in search state updates — added serialization lock and read-modify-write fallback
- DB migration for `Transfer.Destination` column
- Docker build with .NET 10 noble base images
