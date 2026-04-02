---
# slskd-bg01
title: Fix DbUpdateConcurrencyException in search finalization
status: completed
type: bug
priority: high
created_at: 2026-04-02T00:00:00Z
updated_at: 2026-04-02T14:00:25Z
---

## Description

When multiple searches are in-flight simultaneously, finalizing search results throws `DbUpdateConcurrencyException`. This happens because concurrent search result callbacks try to update the same search records in the SQLite database, causing optimistic concurrency conflicts.

## Error

```
Failed to finalize search for 'All Eyes On This': The database operation was expected to affect 1 row(s), but actually affected 0 row(s)
Microsoft.EntityFrameworkCore.DbUpdateConcurrencyException
  at SearchService.<>c__DisplayClass25_0.<StartAsync>b__0(...)
  at SoulseekClient.<>c__DisplayClass364_0.<SearchToCallbackAsync>g__UpdateState|0(...)
```

## Root cause

`SearchService.Update(Search search)` uses EF Core optimistic concurrency. When multiple search result callbacks fire concurrently, they read-modify-write the same `Search` entity. The second write fails because the row was already modified by the first.

## Likely location

- `src/slskd/Search/SearchService.cs` — `StartAsync` method, the `UpdateState` callback
- `src/slskd/Search/SearchService.cs` — `Update(Search search)` method

## Possible fixes

1. **Add retry on concurrency exception**: Catch `DbUpdateConcurrencyException` in `Update()`, reload the entity, and retry the update.
2. **Serialize search state updates**: Use a lock or semaphore around `Update()` so concurrent callbacks don't collide.
3. **Use raw SQL UPDATE instead of EF tracked entity**: Avoids the optimistic concurrency check entirely for simple field updates.
4. **Queue state updates**: Instead of updating DB directly in the callback, queue updates and process them serially.

## Reproduction

Run 5+ concurrent searches via the API:
```bash
for i in $(seq 1 5); do
  curl -s -X POST http://localhost:5030/api/v0/searches \
    -H "X-API-Key: $API_KEY" \
    -H "Content-Type: application/json" \
    -d "{\"searchText\": \"test query $i\"}" &
done
wait
```

Wait for results to come in — the exception occurs during finalization, not during the POST.

## Impact

- Search results may still be usable despite the error (the search data is in memory)
- But the search record in the DB may be left in an inconsistent state
- Workaround: increase delay between searches (currently using 10s in crate-sync)


## Summary of Changes

Added a per-search `updateLock` object in `SearchService.StartAsync()` to serialize all database updates (`Update(search)`) and shared `search` variable mutations within a single search lifecycle. The lock is acquired in:

- The `stateChanged` callback (state transition + DB write)
- The `responseReceived` callback (count updates + DB write)
- The finalization block (completion state + responses + DB write)

This prevents the `DbUpdateConcurrencyException` that occurred when the `stateChanged` callback (fired synchronously by Soulseek.NET on the Completed transition) raced with the finalization code or the rate-limited `responseReceived` callback. SignalR broadcasts remain outside the lock to avoid holding it during async I/O.

**Fix approach:** Option 2 from the bean — serialize search state updates with a lock.
