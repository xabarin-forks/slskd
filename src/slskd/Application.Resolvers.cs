// <copyright file="Application.Resolvers.cs" company="JP Dillingham">
//           ▄▄▄▄     ▄▄▄▄     ▄▄▄▄
//     ▄▄▄▄▄▄█  █▄▄▄▄▄█  █▄▄▄▄▄█  █
//     █__ --█  █__ --█    ◄█  -  █
//     █▄▄▄▄▄█▄▄█▄▄▄▄▄█▄▄█▄▄█▄▄▄▄▄█
//   ┍━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━ ━  ━┉   ┉     ┉
//   │ Copyright (c) JP Dillingham.
//   │
//   │ This program is free software: you can redistribute it and/or modify
//   │ it under the terms of the GNU Affero General Public License as published
//   │ by the Free Software Foundation, version 3.
//   │
//   │ This program is distributed in the hope that it will be useful,
//   │ but WITHOUT ANY WARRANTY; without even the implied warranty of
//   │ MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
//   │ GNU Affero General Public License for more details.
//   │
//   │ You should have received a copy of the GNU Affero General Public License
//   │ along with this program.  If not, see https://www.gnu.org/licenses/.
//   │
//   │ This program is distributed with Additional Terms pursuant to Section 7
//   │ of the AGPLv3.  See the LICENSE file in the root directory of this
//   │ project for the complete terms and conditions.
//   │
//   │ https://slskd.org
//   │
//   ├╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ ╌ ╌╌╌╌ ╌
//   │ SPDX-FileCopyrightText: JP Dillingham
//   │ SPDX-License-Identifier: AGPL-3.0-only
//   ╰───────────────────────────────────────────╶──── ─ ─── ─  ── ──┈  ┈
// </copyright>

namespace slskd
{
    using System;
    using System.Collections.Generic;
    using System.Diagnostics;
    using System.IO;
    using System.Linq;
    using System.Net;
    using System.Threading;
    using System.Threading.Tasks;
    using Serilog;
    using slskd.Telemetry;
    using Soulseek;

    public sealed partial class Application
    {
        private async Task EnqueueDownload(string username, IPEndPoint endpoint, string filename)
        {
            Metrics.Enqueue.RequestsReceived.Inc(1);

            /*
                circuit breaker/failsafe:

                if it would take longer than three minutes to process this request based on the number of waiting requests
                and the average processing latency, reject the request automatically to alleviate pressure on the system.

                the requesting client will almost certainly consider any file for which it hasn't gotten confirmation
                in over a minute to be failed, over 3 minutes is a safety buffer.
            */
            if (EnqueueQueueDepth * CurrentEnqueueLatency > 180_000)
            {
                Metrics.Enqueue.RequestsDropped.Inc(1);
                throw new DownloadEnqueueException("Overwhelmed with requests; try again later.");
            }

            var stopwatch = new Stopwatch();
            var decisionStopwatch = new Stopwatch();

            SemaphoreSlim userSemaphore = null;
            Task userSemaphoreWaitTask;
            bool userSemaphoreAcquired = false;

            bool enqueueRequestsSemaphoreAcquired = false;

            try
            {
                if (Users.IsBlacklisted(username, endpoint.Address))
                {
                    Log.Information("Rejected enqueue request for blacklisted user {Username} ({IP})", username, endpoint.Address);
                    throw new DownloadEnqueueException("File not shared.");
                }

                /*
                    for limits to work properly (and to help alleviate strain from the db, make incoming requests 'fair' among competing users),
                    we need to ensure that we process only one request per user at a time.

                    it's important that we obtain the user semaphore FIRST (before the global semaphore) to prevent one user
                    from monopolizing the request queue; users must 'go to the back of the line' for each request

                    hopefully this process takes < 10ms on most systems, but on low-spec systems with high traffic, this
                    round-robin approach helps guarantee the best QoS for peers
                */
                Interlocked.Increment(ref EnqueueQueueDepth); // any request waiting on any semaphore counts

                try
                {
                    // obtain exclusive access over the user dictionary. if this blocks it'll only be for a few ns
                    // we should also only be holding it for a few ns per request
                    await UserEnqueueSemaphoreSyncRoot.WaitAsync();

                    try
                    {
                        // get the user's semaphore and START waiting; if we wait we'll tie up the sync root
                        userSemaphore = UserEnqueueSemaphores.GetOrAdd(username, new SemaphoreSlim(initialCount: 1, maxCount: 1));
                        userSemaphoreWaitTask = userSemaphore.WaitAsync();
                    }
                    finally
                    {
                        UserEnqueueSemaphoreSyncRoot.Release();
                    }

                    await userSemaphoreWaitTask;
                    userSemaphoreAcquired = true;

                    await GlobalEnqueueSemaphore.WaitAsync();
                    enqueueRequestsSemaphoreAcquired = true;
                }
                finally
                {
                    Interlocked.Decrement(ref EnqueueQueueDepth);
                    Metrics.Enqueue.CurrentQueueDepth.Set(EnqueueQueueDepth);
                }

                stopwatch.Start();

                // in order to properly determine if the requested file would exceed any limits, we need to know the size of the file
                // it helps, too, that this will tell us whether the file is even shared.
                (string Host, string Filename, long Size) resolved;

                try
                {
                    resolved = await Shares.ResolveFileAsync(filename);
                }
                catch (NotFoundException)
                {
                    throw new DownloadEnqueueException("File not shared.");
                }

                // get the user's group. this will be the name of the user's group, if they have been added to a
                // user defined group, or one of the built-ins; 'default', 'privileged', 'leecher', or 'blacklisted'
                var group = await Users.GetOrFetchGroupAsync(username);

                // privileged users aren't subject to limits (for now)
                // i'm putting this off because 1) limits are unique to slskd, so all other clients are "unlimited"
                // and 2) i can't figure out what the limits would be, if not unlimited. users should get some level
                // of control, but i'd need to figure out a lower bound
                if (string.Equals(group, PrivilegedGroup))
                {
                    Log.Debug("Limits bypassed for {Username} and {File}; user is privileged", username, filename);
                    await Transfers.Uploads.EnqueueAsync(username, filename);
                    return;
                }

                // we'll fall back to global limits for any limit that isn't set at the group level
                var global = Options.Transfers.Upload.Limits;

                // resolve the limits for this user's group.
                Options.TransfersOptions.LimitsOptions limits;

                if (Options.Transfers.Groups.UserDefined.TryGetValue(group, out var userDefinedOptions))
                {
                    limits = userDefinedOptions.Upload.Limits;
                }
                else
                {
                    limits = group switch
                    {
                        DefaultGroup => Options.Transfers.Groups.Default.Upload.Limits,
                        LeecherGroup => Options.Transfers.Groups.Leechers.Upload.Limits,
                        _ => Options.Transfers.Groups.Default.Upload.Limits, // that's weird! we'll just go with defaults..
                    };
                }

                bool IsNull(Options.TransfersOptions.LimitsOptions.Limits lim, Options.TransfersOptions.LimitsOptions.Limits global)
                    => (lim is null && global is null) || ((lim?.Files ?? global?.Files ?? lim?.Megabytes ?? global?.Megabytes ?? lim.Failures ?? global.Failures) is null);

                /*
                 * we have limits set, so now we have to fetch the data and compare to see if any would be hit if we allow this transfer to be enqueued.
                 * the strategy here is to summarize all uploads:
                 * 1) belonging to this user
                 * 2) that were started within the time period
                 * 3) that did not end due to an error (state includes errored, exception column is set)
                */
                (bool Files, bool Megabytes) OverLimits(
                    int files,
                    long bytes,
                    Options.TransfersOptions.LimitsOptions.Limits options,
                    Options.TransfersOptions.LimitsOptions.Limits defaults,
                    long size)
                {
                    var filesOver = false;
                    var megabytesOver = false;
                    var byteLimitInMegabytes = options?.Megabytes ?? defaults?.Megabytes;

                    if (byteLimitInMegabytes is not null && (bytes + size) > (byteLimitInMegabytes * 1000L * 1000L))
                    {
                        Log.Debug("Projected bytes {Bytes} exceeds limit {Limit}", bytes + size, byteLimitInMegabytes * 1000L * 1000L);
                        megabytesOver = true;
                    }

                    var fileLimit = options?.Files ?? defaults?.Files;

                    if (fileLimit is not null && (files + 1) > fileLimit)
                    {
                        Log.Debug("Projected file count {Files} exceeds limit {Limit}", files + 1, fileLimit);
                        filesOver = true;
                    }

                    return (filesOver, megabytesOver);
                }

                decisionStopwatch.Start();

                var stats = Transfers.Uploads.GetUserStatistics(username, DateTime.UtcNow);

                // start with the queue, since that should contain the fewest files and should be the least expensive to check
                // "queued" includes both queued and in progress; records with a null EndedAt property, which is guaranteed to be set
                // for terminal transfers.
                if (!IsNull(limits?.Queued, global?.Queued))
                {
                    var over = OverLimits(
                        files: stats.QueuedFiles,
                        bytes: stats.QueuedBytes,
                        options: limits?.Queued,
                        defaults: global?.Queued,
                        size: resolved.Size);

                    if (over.Files || over.Megabytes)
                    {
                        Log.Information("Rejected enqueue request for user {Username}: Queued limits exceeded", username);

                        // note: return exactly 'Too many files' or 'Too many megabytes' to ensure interop with other clients.
                        // these messages are retryable, while anything else is not
                        throw new DownloadEnqueueException($"Too many {(over.Megabytes ? "megabytes" : "files")}");
                    }
                }

                // start with weekly, as this is the most likely limit to be hit and we want to keep the work to a minimum
                // transfers that 'count' for the weekly limit are uploads that:
                // * started within the last week
                // * which have or have not ended (assuming queued files will complete)
                // * that were not errored
                if (!IsNull(limits?.Weekly, global?.Weekly))
                {
                    var failureLimit = limits?.Weekly?.Failures ?? global?.Weekly?.Failures;

                    if (failureLimit is not null && stats.WeeklyFailedFiles >= failureLimit)
                    {
                        Log.Information("Rejected enqueue request for user {Username}: Weekly failure limit met or exceeded", username);
                        throw new DownloadEnqueueException("Too many failed transfers this week");
                    }

                    var over = OverLimits(
                        files: stats.WeeklySucceededFiles,
                        bytes: stats.WeeklySucceededBytes,
                        options: limits?.Weekly,
                        defaults: global?.Weekly,
                        size: resolved.Size);

                    if (over.Files || over.Megabytes)
                    {
                        Log.Information("Rejected enqueue request for user {Username}: Weekly limits exceeded", username);
                        throw new DownloadEnqueueException($"Too many {(over.Files ? "files" : "megabytes")} this week");
                    }
                }

                // lastly, check daily limits. the criteria for this is the same as weekly, just looking over the previous day instead
                // of the previous 7.
                if (!IsNull(limits?.Daily, global?.Daily))
                {
                    var failureLimit = limits?.Daily?.Failures ?? global?.Daily?.Failures;

                    if (failureLimit is not null && stats.DailyFailedFiles >= failureLimit)
                    {
                        Log.Information("Rejected enqueue request for user {Username}: Daily failure limit met or exceeded", username);
                        throw new DownloadEnqueueException("Too many failed transfers today");
                    }

                    var over = OverLimits(
                        files: stats.DailySucceededFiles,
                        bytes: stats.DailySucceededBytes,
                        options: limits?.Daily,
                        defaults: global?.Daily,
                        size: resolved.Size);

                    if (over.Files || over.Megabytes)
                    {
                        Log.Information("Rejected enqueue request for user {Username}: Daily limits exceeded", username);
                        throw new DownloadEnqueueException($"Too many {(over.Files ? "files" : "megabytes")} today");
                    }
                }

                decisionStopwatch.Stop();

                await Transfers.Uploads.EnqueueAsync(username, filename);

                stopwatch.Stop();

                // we only report metrics for successes so that each value is guaranteed to include the enqueue latency
                Metrics.Enqueue.RequestsAccepted.Inc(1);
                Metrics.Enqueue.Latency.Observe(stopwatch.ElapsedMilliseconds);
                Metrics.Enqueue.CurrentLatency.Update(stopwatch.ElapsedMilliseconds);

                Interlocked.Exchange(ref CurrentEnqueueLatency, Metrics.Enqueue.CurrentLatency.Value);

                Log.Information("Enqueue of {Filename} to {Username} completed in {ElapsedOverall}ms, decision made in {ElapsedDecision}ms", filename, username, stopwatch.ElapsedMilliseconds, decisionStopwatch.ElapsedMilliseconds);
            }
            catch (DownloadEnqueueException)
            {
                Metrics.Enqueue.RequestsRejected.Inc(1);
                throw;
            }
            finally
            {
                if (decisionStopwatch.IsRunning)
                {
                    decisionStopwatch.Stop();
                }

                // decision latency is reported here so that we can track both successes and failures; they do the same
                // work so lumping them together gives us the clearest picture
                Metrics.Enqueue.DecisionLatency.Observe(decisionStopwatch.ElapsedMilliseconds);
                Metrics.Enqueue.CurrentDecisionLatency.Update(decisionStopwatch.ElapsedMilliseconds);

                if (userSemaphoreAcquired)
                {
                    userSemaphore.Release();
                }

                if (enqueueRequestsSemaphoreAcquired)
                {
                    GlobalEnqueueSemaphore.Release();
                }
            }
        }

        /// <summary>
        ///     Creates and returns an instances of <see cref="BrowseResponse"/> in response to a remote request.
        /// </summary>
        /// <param name="username">The username of the requesting user.</param>
        /// <param name="endpoint">The IP endpoint of the requesting user.</param>
        /// <returns>A Task resolving an IEnumerable of Soulseek.Directory.</returns>
        private async Task<BrowseResponse> BrowseResponseResolver(string username, IPEndPoint endpoint)
        {
            Metrics.Browse.RequestsReceived.Inc(1);

            if (Users.IsBlacklisted(username, endpoint.Address))
            {
                Log.Information("Returned empty browse listing for blacklisted user {Username} ({IP})", username, endpoint.Address);
                return new BrowseResponse();
            }

            try
            {
                var sw = new Stopwatch();
                sw.Start();

                BrowseResponse response = default;

                var cacheFilename = Path.Combine(Program.DataDirectory, "browse.cache");
                var cacheFileInfo = Files.ResolveFileInfo(cacheFilename);

                if (!cacheFileInfo.Exists)
                {
                    Log.Warning("Browse response not cached. Rebuilding...");
                    response = await CacheBrowseResponse();
                }
                else
                {
                    var stream = new FileStream(cacheFilename, FileMode.Open, FileAccess.Read);
                    response = new RawBrowseResponse(cacheFileInfo.Length, stream);
                }

                Log.Information("Sent browse response to {User}", username);

                sw.Stop();

                Metrics.Browse.ResponseLatency.Observe(sw.ElapsedMilliseconds);
                Metrics.Browse.CurrentResponseLatency.Update(sw.ElapsedMilliseconds);
                Metrics.Browse.ResponsesSent.Inc(1);

                return response;
            }
            catch (Exception ex)
            {
                Log.Warning(ex, "Failed to resolve browse response: {Message}", ex.Message);
                throw;
            }
        }

        /// <summary>
        ///     Creates and returns a <see cref="Soulseek.Directory"/> in response to a remote request.
        /// </summary>
        /// <param name="username">The username of the requesting user.</param>
        /// <param name="endpoint">The IP endpoint of the requesting user.</param>
        /// <param name="token">The unique token for the request, supplied by the requesting user.</param>
        /// <param name="directory">The requested directory.</param>
        /// <returns>A Task resolving an instance of Soulseek.Directory containing the contents of the requested directory.</returns>
        private async Task<IEnumerable<Soulseek.Directory>> DirectoryContentsResponseResolver(string username, IPEndPoint endpoint, int token, string directory)
        {
            if (Users.IsBlacklisted(username, endpoint.Address))
            {
                Log.Information("Returned empty directory listing for blacklisted user {Username} ({IP})", username, endpoint.Address);
                return [new Soulseek.Directory(directory)];
            }

            try
            {
                var dir = await Shares.ListDirectoryAsync(directory);
                return [dir];
            }
            catch (Exception ex)
            {
                Log.Warning(ex, "Failed to resolve directory contents: {Message}", ex.Message);
                throw;
            }
        }

        private Task<int?> PlaceInQueueResolver(string username, IPEndPoint endpoint, string filename)
        {
            try
            {
                var place = Transfers.Uploads.Queue.EstimatePosition(username, filename);
                return Task.FromResult((int?)place);
            }
            catch (NotFoundException)
            {
                return Task.FromResult<int?>(null);
            }
            catch (Exception ex)
            {
                Log.Warning(ex, "Failed to estimate place in queue for {Filename} requested by {Username}", filename, username);
                throw;
            }
        }

        /// <summary>
        ///     Creates and returns a <see cref="Response"/> in response to the given <paramref name="query"/>.
        /// </summary>
        /// <param name="username">The username of the requesting user.</param>
        /// <param name="token">The search token.</param>
        /// <param name="query">The search query.</param>
        /// <returns>A Task resolving a SearchResponse, or null.</returns>
        private async Task<SearchResponse> SearchResponseResolver(string username, int token, SearchQuery query)
        {
            Metrics.Search.Incoming.RequestsReceived.Inc(1);
            Metrics.Search.Incoming.CurrentRequestReceiveRate.CountUp(1);

            /*
                if the host is struggling to process incoming search results in a timely manner, requests will back up
                behind the SearchResponseSemaphore, potentially infinitely until the application runs out of memory and
                crashes.

                to prevent this from happening we must count the number of waiting requests in SearchResponseQueueDepth,
                and if that count exceeds the configured CircuitBreaker, we drop the search request and don't attempt
                to resolve a response.

                search requests arrive very consistently at a rate of about 30 per second, so we have about ~33 milliseconds
                to process each request on average before we get into trouble.
            */
            if (IncomingSearchRequestQueueDepth > OptionsMonitor.CurrentValue.Throttling.Search.Incoming.CircuitBreaker)
            {
                Metrics.Search.Incoming.RequestsDropped.Inc(1);
                Metrics.Search.Incoming.CurrentRequestDropRate.CountUp(1);

                return null;
            }

            Interlocked.Increment(ref IncomingSearchRequestQueueDepth);

            try
            {
                await IncomingSearchRequestSemaphore.WaitAsync();
            }
            finally
            {
                Interlocked.Decrement(ref IncomingSearchRequestQueueDepth);
                Metrics.Search.Incoming.CurrentRequestQueueDepth.Set(IncomingSearchRequestQueueDepth);
            }

            try
            {
                var sw = new Stopwatch();
                sw.Start();

                if (Users.IsBlacklisted(username))
                {
                    return null;
                }

                if (CompiledSearchRequestFilters.Any(filter => filter.IsMatch(query.SearchText)))
                {
                    return null;
                }

                // sometimes clients send search queries consisting only of exclusions; drop them.
                // no other clients send search results for these, even though it is technically possible.
                if (query.Terms.Count == 0)
                {
                    return null;
                }

                var filterLatency = sw.ElapsedMilliseconds;
                Metrics.Search.Incoming.Filter.Latency.Observe(filterLatency);
                Metrics.Search.Incoming.Filter.CurrentLatency.Update(filterLatency);

                try
                {
                    // append the list of excluded search phrases supplied by the server
                    // see https://github.com/jpdillingham/Soulseek.NET/issues/803
                    var queryWithExclusionsApplied = new SearchQuery(terms: query.Terms, exclusions: query.Exclusions.Concat(ExcludedSearchPhrases).Distinct());

                    var results = await Shares.SearchAsync(queryWithExclusionsApplied, limit: OptionsMonitor.CurrentValue.Throttling.Search.Incoming.ResponseFileLimit);

                    var queryLatency = sw.ElapsedMilliseconds - filterLatency;
                    Metrics.Search.Incoming.Query.Latency.Observe(queryLatency);
                    Metrics.Search.Incoming.Query.CurrentLatency.Update(queryLatency);

                    SearchResponse response = null;

                    if (results.Any())
                    {
                        // fetch the user's IP address so that we can check whether it's blacklisted.
                        // it's unfortunate that we have to do this to get the IP, but we have to do it
                        // anyway to send the results, and the information is cached. whether we do it here
                        // or Soulseek.NET does it under the hood doesn't really matter.
                        try
                        {
                            var endpoint = await Client.GetUserEndPointAsync(username);

                            if (Users.IsBlacklisted(username, endpoint.Address))
                            {
                                return null;
                            }
                        }
                        catch (Soulseek.UserOfflineException)
                        {
                            return null;
                        }

                        // make sure our average speed (as reported by the server) is reasonably up to date
                        // we do this because we send the information along with the search response
                        await RefreshUserStatistics();

                        // note: the following uses cached user data to determine group, so if the user's data
                        // isn't cached they may get a forecast based on the wrong group.  this is a hot path though,
                        // and we don't want to incur the massive penalties that would caching data for each request.
                        var forecastedPosition = Transfers.Uploads.Queue.ForecastPosition(username);

                        Log.Debug("Sending search response with {Count} files to {Username} for query '{Query}'", results.Count(), username, query.SearchText);

                        response = new SearchResponse(
                            Client.Username,
                            token,
                            uploadSpeed: State.CurrentValue.User.Statistics.AverageSpeed,
                            hasFreeUploadSlot: forecastedPosition == 0,
                            queueLength: forecastedPosition,
                            fileList: results);
                    }

                    sw.Stop();

                    Metrics.Search.Incoming.ResponseLatency.Observe(sw.ElapsedMilliseconds);
                    Metrics.Search.Incoming.CurrentResponseLatency.Update(sw.ElapsedMilliseconds);

                    if (response is not null)
                    {
                        Metrics.Search.Incoming.ResponsesSent.Inc(1);
                        Metrics.Search.Incoming.CurrentResponseSendRate.CountUp(1);
                    }

                    // if no results, either return null or an instance of SearchResponse with a fileList of length 0 in either case, no
                    // response will be sent to the requestor.
                    return response;
                }
                catch (Exception ex)
                {
                    Log.Warning(ex, "Failed to resolve search response: {Message}", ex.Message);
                    throw;
                }
            }
            finally
            {
                IncomingSearchRequestSemaphore.Release();
            }
        }

        private void ShareState_OnChange((ShareState Previous, ShareState Current) state)
        {
            var (previous, current) = state;
            bool rebuildBrowseCache = false;

            if (!previous.Scanning && current.Scanning)
            {
                // the scan is starting. update the application state without manipulation
                SharesRefreshStarted = DateTime.UtcNow;

                State.SetValue(s => s with { Shares = current });

                Log.Information("Share scan started");
            }
            else if (previous.Scanning && !current.Scanning)
            {
                // the scan is finishing. update the application state without manipulation...
                State.SetValue(s => s with { Shares = current });

                if (current.Faulted)
                {
                    Log.Error("Failed to scan shares.");
                }
                else
                {
                    // ...but if it completed successfully, immediately update again to lower the pending flag
                    State.SetValue(state => state with { Shares = state.Shares with { ScanPending = false } });
                    Log.Information("Shares scanned successfully. Found {Directories} directories and {Files} files in {Duration}ms", current.Directories, current.Files, (DateTime.UtcNow - SharesRefreshStarted).TotalMilliseconds);

                    SharesRefreshStarted = default;

                    if (Client.State.HasFlag(SoulseekClientStates.Connected | SoulseekClientStates.LoggedIn))
                    {
                        _ = Task.Run(async () =>
                        {
                            await Client.SetSharedCountsAsync(State.CurrentValue.Shares.Directories, State.CurrentValue.Shares.Files);
                            await RefreshUserStatistics(force: true);
                        });
                    }
                }
            }
            else if (!previous.Ready && current.Ready)
            {
                // the share transitioned into ready without completing a scan; it was loaded from disk
                // this will (or should) also be true when the scan completes, which is why the code is using an else if here,
                // but only if it happens without a corresponding lowering of the scanning flag do we want to execute this.
                State.SetValue(state => state with { Shares = current with { ScanPending = false } });
                Log.Information("Share cache loaded from disk successfully. Sharing {Directories} directories and {Files} files", current.Directories, current.Files);
                rebuildBrowseCache = true;
            }
            else
            {
                // the scan is neither starting nor finishing; this is a status update of some sort,
                // not a state change. we want to clamp the frequency of these during a scan to avoid overwhelming clients,
                // only update if the progress has changed by at least 1%.
                var lastProgress = Math.Round(previous.ScanProgress * 100);
                var currentProgress = Math.Round(current.ScanProgress * 100);

                if (lastProgress != currentProgress && Math.Round(currentProgress, 0) % 1d == 0)
                {
                    State.SetValue(s => s with { Shares = current });
                    Log.Information("Scanned {Percent}% of shared directories. Found {Files} files so far.", currentProgress, current.Files);
                }
            }

            // if the host configuration changed, update *just* the hosts to avoid stepping on anything that might
            // have also happened above. a change in hosts will invalidate the cache, so do that too.
            if (previous.Hosts.ToJson() != current.Hosts.ToJson())
            {
                State.SetValue(state => state with
                {
                    Shares = state.Shares with
                    {
                        Hosts = current.Hosts,
                        Directories = current.Directories,
                        Files = current.Files,
                    },
                });

                rebuildBrowseCache = true;
            }

            // if a scan just completed successfully (but not failed!), shares were loaded from disk, or
            // host configuration changed, rebuild caches and upload shares to the network controller (if connected)
            if (rebuildBrowseCache)
            {
                _ = CacheBrowseResponse();
                _ = Relay.Client.SynchronizeAsync();
            }
        }

        private async Task<BrowseResponse> CacheBrowseResponse()
        {
            try
            {
                var sw = new Stopwatch();
                sw.Start();

                var directories = await Shares.BrowseAsync();
                var response = new BrowseResponse(directories);
                var temp = Path.Combine(Path.GetTempPath(), Path.GetRandomFileName());
                var destination = Path.Combine(Program.DataDirectory, "browse.cache");

                Log.Information("Warming browse response cache...");
                await System.IO.File.WriteAllBytesAsync(temp, response.ToByteArray());

                Log.Debug("Saved cache to temp file {File}", temp);

                System.IO.File.Move(temp, destination, overwrite: true);

                sw.Stop();
                Log.Information("Browse response cached successfully in {Duration}ms", sw.ElapsedMilliseconds);
                return response;
            }
            catch (Exception ex)
            {
                Log.Error(ex, "Error caching browse response: {Message}", ex.Message);
                throw;
            }
        }

        /// <summary>
        ///     Creates and returns a <see cref="UserInfo"/> object in response to a remote request.
        /// </summary>
        /// <param name="username">The username of the requesting user.</param>
        /// <param name="endpoint">The IP endpoint of the requesting user.</param>
        /// <returns>A Task resolving the UserInfo instance.</returns>
        private async Task<UserInfo> UserInfoResolver(string username, IPEndPoint endpoint)
        {
            byte[] pictureBytes = null;

            if (!string.IsNullOrWhiteSpace(Options.Soulseek.Picture))
            {
                try
                {
                    // note: the Picture setting is validated at startup to ensure it exists and that
                    // it is readable
                    pictureBytes = await System.IO.File.ReadAllBytesAsync(Options.Soulseek.Picture);
                }
                catch (Exception ex)
                {
                    // this isn't a serious enough problem to prevent us from continuing, so we'll just
                    // log a warning and continue, omitting the picture
                    Log.Warning("Failed to read Soulseek picture {Picture}: {Message}", Options.Soulseek.Picture, ex.Message);
                }
            }

            if (Users.IsBlacklisted(username, endpoint.Address))
            {
                return new UserInfo(
                    description: Options.Soulseek.Description,
                    uploadSlots: 0,
                    queueLength: int.MaxValue,
                    hasFreeUploadSlot: false,
                    picture: pictureBytes);
            }

            try
            {
                // note: users must first be watched or cached for leech and privilege detection to work.
                // we are deliberately skipping it here; if the username is watched
                // leech detection works and they get accurate info, if not, they won't
                var groupName = await Users.GetOrFetchGroupAsync(username);
                var group = Transfers.Uploads.Queue.GetGroupInfo(groupName);

                // forecast the position at which this user would enter the queue if they were to request
                // a file at this moment. this will be zero if a slot is available and the transfer would
                // begin immediately
                var forecastedPosition = Transfers.Uploads.Queue.ForecastPosition(username);

                // if i get a user's info to determine whether i want to download files from them,
                // i want to know how many slots they have, which gives me an idea of how fast their
                // queue moves, and the length of the queue *ahead of me*, meaning how long i'd have to
                // wait until my first download starts.
                // revisited 3 years later: why was it important to leave this comment??
                var info = new UserInfo(
                    description: Options.Soulseek.Description,
                    uploadSlots: group.Slots,
                    queueLength: forecastedPosition,
                    hasFreeUploadSlot: forecastedPosition == 0,
                    picture: pictureBytes);

                return info;
            }
            catch (Exception ex)
            {
                Log.Warning(ex, "Failed to resolve user info: {Message}", ex.Message);
                throw;
            }
        }
    }
}
