# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Task tracking

Run `beans prime` before anything else

## Project Overview

slskd is a modern web-based client for the Soulseek file-sharing network, built as a daemon with a REST API and React frontend. Licensed AGPL-3.0-only.

- **Backend:** C# / ASP.NET Core targeting .NET 10.0
- **Frontend:** React 18 with TypeScript, Semantic UI, built via Vite
- **Database:** SQLite with Entity Framework Core + Dapper
- **Soulseek protocol:** via the `Soulseek` NuGet package (v9.0.0)

## Build Commands

All scripts are in `bin/` and should be run from the repo root:

```bash
./bin/build                  # Full build (web + dotnet + all tests)
./bin/build --web-only       # Build frontend only
./bin/build --dotnet-only    # Build backend only
./bin/build --skip-tests     # Build without running tests
./bin/watch                  # dotnet watch for backend
./bin/watch --web            # npm start for frontend (needs backend running)
```

## Testing

Test framework: **xUnit** with AutoFixture and Moq.

```bash
# Run all unit tests
dotnet test --configuration Release tests/slskd.Tests.Unit

# Run all integration tests
dotnet test --configuration Release tests/slskd.Tests.Integration

# Run a specific test class
dotnet test --configuration Release tests/slskd.Tests.Unit --filter "FullyQualifiedName~ClassName"

# Code coverage (outputs lcov.info)
./bin/cover
```

## Linting

```bash
./bin/lint           # Check C# formatting (dotnet format --verify-no-changes)
./bin/lint --fix     # Auto-fix C# formatting

# Frontend (run from src/web/)
npm run lint         # ESLint check
npm run lint:fix     # ESLint auto-fix
```

C# uses StyleCop Analyzers + SonarAnalyzer configured in `src/slskd/Properties/analysis.ruleset` and `src/slskd/Properties/stylecop.json`.

## Architecture

### Backend (`src/slskd/`)

The backend is a single ASP.NET Core project organized by domain:

| Directory | Purpose |
|-----------|---------|
| `Core/` | Core domain logic and services |
| `Search/` | Soulseek search implementation |
| `Transfers/` | Upload/download management |
| `Shares/` | Local file share management and scanning |
| `Users/` | User management and permissions |
| `Messaging/` | Soulseek messaging |
| `Files/` | File handling |
| `Relay/` | Relay functionality for distributed access |
| `Integrations/` | External integrations (FTP, etc.) |
| `Events/` | Event system |
| `Telemetry/` | Prometheus metrics, Serilog logging, Grafana Loki |
| `Common/` | Shared utilities and extensions |

Key files (split into partial classes for maintainability):
- `Application.cs` — Core application class: constructor, fields/properties, StartAsync/StopAsync, socket keepalive
- `Application.SoulseekHandlers.cs` — Soulseek client event handlers (Client_*), OptionsMonitor_OnChange
- `Application.Maintenance.cs` — Clock handlers, pruning (files/transfers/searches), share rescanning
- `Application.Resolvers.cs` — Soulseek callback resolvers (EnqueueDownload, SearchResponseResolver, BrowseResponseResolver, UserInfoResolver, etc.)
- `Program.cs` — Entrypoint, CLI args, config loading, Kestrel setup, static helpers
- `Program.DependencyInjection.cs` — DI container configuration, DbContext setup
- `Program.WebApplication.cs` — ASP.NET services (auth, SignalR, Swagger) and middleware pipeline
- `Program.Logging.cs` — Serilog global logger configuration

### Frontend (`src/web/`)

React 18 SPA using Semantic UI React for components and React Router v6 for routing. Built with Vite. The build output is copied to `src/slskd/wwwroot/` and served as static files by the backend.

Key config:
- `vite.config.js` — Build config, LESS preprocessing, dev proxy, Semantic UI theme alias
- `index.html` — Entry point (at project root, not in `public/`)

Real-time updates use SignalR (`@microsoft/signalr`).

### Versioning

Automatic from git: `<latest-tag>+<short-sha>`. Docker tags use hyphen instead of `+` for OCI compliance.

## Environment Requirements

- .NET 10.0 SDK
- Node.js 18+ (for frontend)
- **Recommended:** Use `mise install` to get exact versions (see `.mise.toml`)
