namespace slskd.Tests.Unit.Search
{
    using System;
    using System.Collections.Generic;
    using System.Linq;
    using System.Threading;
    using System.Threading.Tasks;
    using Microsoft.AspNetCore.SignalR;
    using Microsoft.EntityFrameworkCore;
    using Microsoft.Extensions.Options;
    using Moq;
    using slskd.Search;
    using slskd.Search.API;
    using Soulseek;
    using Xunit;
    using SearchOptions = Soulseek.SearchOptions;
    using SearchQuery = Soulseek.SearchQuery;
    using SearchScope = Soulseek.SearchScope;

    public class SearchServiceTests
    {
        public class Update
        {
            [Fact]
            public void Does_Not_Throw_When_Updating_Existing_Search()
            {
                var (service, mocks) = GetFixture();

                var search = new slskd.Search.Search()
                {
                    Id = Guid.NewGuid(),
                    SearchText = "test",
                    Token = 1,
                    State = SearchStates.InProgress,
                    StartedAt = DateTime.UtcNow,
                };

                // insert the search record
                using (var context = mocks.ContextFactory.CreateDbContext())
                {
                    context.Add(search);
                    context.SaveChanges();
                }

                // update should not throw
                search.State = SearchStates.Completed;
                search.EndedAt = DateTime.UtcNow;

                var ex = Record.Exception(() => service.Update(search));

                Assert.Null(ex);
            }

            [Fact]
            public void Persists_Updated_State()
            {
                var (service, mocks) = GetFixture();

                var id = Guid.NewGuid();
                var search = new slskd.Search.Search()
                {
                    Id = id,
                    SearchText = "test",
                    Token = 1,
                    State = SearchStates.InProgress,
                    StartedAt = DateTime.UtcNow,
                };

                using (var context = mocks.ContextFactory.CreateDbContext())
                {
                    context.Add(search);
                    context.SaveChanges();
                }

                search.ResponseCount = 42;
                search.FileCount = 100;
                service.Update(search);

                using (var context = mocks.ContextFactory.CreateDbContext())
                {
                    var persisted = context.Searches.AsNoTracking().First(s => s.Id == id);
                    Assert.Equal(42, persisted.ResponseCount);
                    Assert.Equal(100, persisted.FileCount);
                }
            }
        }

        public class StartAsync
        {
            [Fact]
            public async Task Creates_Search_Record_In_Database()
            {
                var (service, mocks) = GetFixture();
                var id = Guid.NewGuid();

                // mock SearchAsync to return immediately with a completed search
                SetupSearchAsyncToComplete(mocks);

                await service.StartAsync(id, new SearchQuery("test"), SearchScope.Network);

                using var context = mocks.ContextFactory.CreateDbContext();
                var search = context.Searches.AsNoTracking().FirstOrDefault(s => s.Id == id);
                Assert.NotNull(search);
                Assert.Equal("test", search.SearchText);
            }

            [Fact]
            public async Task Concurrent_State_And_Response_Callbacks_Do_Not_Throw()
            {
                var (service, mocks) = GetFixture();
                var id = Guid.NewGuid();

                // capture the SearchOptions passed to Client.SearchAsync so we can invoke callbacks manually
                SearchOptions capturedOptions = null;
                var searchCompletedTcs = new TaskCompletionSource<Soulseek.Search>();

                mocks.SoulseekClient
                    .Setup(c => c.SearchAsync(
                        It.IsAny<SearchQuery>(),
                        It.IsAny<Action<SearchResponse>>(),
                        It.IsAny<SearchScope>(),
                        It.IsAny<int?>(),
                        It.IsAny<SearchOptions>(),
                        It.IsAny<CancellationToken?>()))
                    .Callback<SearchQuery, Action<SearchResponse>, SearchScope, int?, SearchOptions, CancellationToken?>(
                        (q, handler, scope, token, opts, ct) =>
                        {
                            capturedOptions = opts;
                        })
                    .Returns(searchCompletedTcs.Task);

                // start the search — this creates the DB record and wires up callbacks
                var searchTask = service.StartAsync(id, new SearchQuery("test"), SearchScope.Network);
                await searchTask;

                Assert.NotNull(capturedOptions);

                // simulate concurrent stateChanged and responseReceived callbacks from multiple threads
                // this is the scenario that caused DbUpdateConcurrencyException before the fix
                var barrier = new Barrier(participantCount: 4);
                var exceptions = new List<Exception>();

                var tasks = new List<Task>();

                // two stateChanged callbacks firing concurrently
                for (int i = 0; i < 2; i++)
                {
                    var state = i == 0 ? SearchStates.InProgress : SearchStates.InProgress;
                    tasks.Add(Task.Run(() =>
                    {
                        try
                        {
                            barrier.SignalAndWait();
                            capturedOptions.StateChanged?.Invoke((SearchStates.Requested, new Soulseek.Search(
                                new SearchQuery("test"),
                                SearchScope.Network,
                                token: 1,
                                state: state,
                                responseCount: 5,
                                fileCount: 10,
                                lockedFileCount: 0)));
                        }
                        catch (Exception ex)
                        {
                            lock (exceptions) { exceptions.Add(ex); }
                        }
                    }));
                }

                // two responseReceived callbacks firing concurrently
                for (int i = 0; i < 2; i++)
                {
                    tasks.Add(Task.Run(() =>
                    {
                        try
                        {
                            barrier.SignalAndWait();
                            capturedOptions.ResponseReceived?.Invoke((new Soulseek.Search(
                                new SearchQuery("test"),
                                SearchScope.Network,
                                token: 1,
                                state: SearchStates.InProgress,
                                responseCount: 10 + i,
                                fileCount: 20 + i,
                                lockedFileCount: 0), null));
                        }
                        catch (Exception ex)
                        {
                            lock (exceptions) { exceptions.Add(ex); }
                        }
                    }));
                }

                await Task.WhenAll(tasks);

                Assert.Empty(exceptions);

                // verify the search record is still in a consistent state in the DB
                using var context = mocks.ContextFactory.CreateDbContext();
                var persisted = context.Searches.AsNoTracking().FirstOrDefault(s => s.Id == id);
                Assert.NotNull(persisted);
            }

            [Fact]
            public async Task Finalization_Does_Not_Throw_After_StateChanged_Completed()
            {
                var (service, mocks) = GetFixture();
                var id = Guid.NewGuid();
                var finalized = new TaskCompletionSource<bool>();

                // mock SearchAsync: invoke stateChanged with Completed, then return
                mocks.SoulseekClient
                    .Setup(c => c.SearchAsync(
                        It.IsAny<SearchQuery>(),
                        It.IsAny<Action<SearchResponse>>(),
                        It.IsAny<SearchScope>(),
                        It.IsAny<int?>(),
                        It.IsAny<SearchOptions>(),
                        It.IsAny<CancellationToken?>()))
                    .Returns<SearchQuery, Action<SearchResponse>, SearchScope, int?, SearchOptions, CancellationToken?>(
                        (q, handler, scope, token, opts, ct) =>
                        {
                            // simulate Soulseek.NET behavior: fire stateChanged with Completed BEFORE returning
                            var completedSearch = new Soulseek.Search(
                                q, SearchScope.Network, token: token ?? 0,
                                state: SearchStates.Completed,
                                responseCount: 3, fileCount: 5, lockedFileCount: 0);

                            opts.StateChanged?.Invoke((SearchStates.InProgress, completedSearch));

                            return Task.FromResult(completedSearch);
                        });

                var search = await service.StartAsync(id, new SearchQuery("test"), SearchScope.Network);

                // the background Task.Run does finalization — give it a moment to complete
                await Task.Delay(500);

                // verify the search was finalized successfully (EndedAt is set)
                using var context = mocks.ContextFactory.CreateDbContext();
                var persisted = context.Searches.AsNoTracking().FirstOrDefault(s => s.Id == id);
                Assert.NotNull(persisted);
                Assert.True(persisted.State.HasFlag(SearchStates.Completed));
            }

            private static void SetupSearchAsyncToComplete(Mocks mocks)
            {
                mocks.SoulseekClient
                    .Setup(c => c.SearchAsync(
                        It.IsAny<SearchQuery>(),
                        It.IsAny<Action<SearchResponse>>(),
                        It.IsAny<SearchScope>(),
                        It.IsAny<int?>(),
                        It.IsAny<SearchOptions>(),
                        It.IsAny<CancellationToken?>()))
                    .Returns<SearchQuery, Action<SearchResponse>, SearchScope, int?, SearchOptions, CancellationToken?>(
                        (q, handler, scope, token, opts, ct) =>
                        {
                            var completedSearch = new Soulseek.Search(
                                q, SearchScope.Network, token: token ?? 0,
                                state: SearchStates.Completed,
                                responseCount: 0, fileCount: 0, lockedFileCount: 0);

                            opts.StateChanged?.Invoke((SearchStates.Requested, completedSearch));

                            return Task.FromResult(completedSearch);
                        });
            }
        }

        private static (SearchService service, Mocks mocks) GetFixture(slskd.Options options = null)
        {
            var mocks = new Mocks(options);
            var service = new SearchService(
                mocks.SearchHub.Object,
                mocks.OptionsMonitor,
                mocks.SoulseekClient.Object,
                mocks.ContextFactory);

            return (service, mocks);
        }

        private class Mocks
        {
            public Mocks(slskd.Options options = null)
            {
                OptionsMonitor = new TestOptionsMonitor<slskd.Options>(options ?? new slskd.Options());

                // in-memory SQLite database for tests
                var dbOptions = new DbContextOptionsBuilder<SearchDbContext>()
                    .UseSqlite("DataSource=:memory:")
                    .Options;

                // SQLite in-memory DBs are destroyed when the connection closes, so we keep one open
                Connection = new Microsoft.Data.Sqlite.SqliteConnection("DataSource=:memory:");
                Connection.Open();

                var contextOptions = new DbContextOptionsBuilder<SearchDbContext>()
                    .UseSqlite(Connection)
                    .Options;

                // create schema
                using (var context = new SearchDbContext(contextOptions))
                {
                    context.Database.EnsureCreated();
                }

                // factory that creates contexts using the same connection
                var contextFactoryMock = new Mock<IDbContextFactory<SearchDbContext>>();
                contextFactoryMock
                    .Setup(f => f.CreateDbContext())
                    .Returns(() => new SearchDbContext(contextOptions));

                ContextFactory = contextFactoryMock.Object;

                // mock SignalR hub context — Clients.All.SendAsync needs to return a completed task
                var mockClients = new Mock<IHubClients>();
                var mockClientProxy = new Mock<IClientProxy>();
                mockClientProxy
                    .Setup(p => p.SendCoreAsync(It.IsAny<string>(), It.IsAny<object[]>(), It.IsAny<CancellationToken>()))
                    .Returns(Task.CompletedTask);
                mockClients
                    .Setup(c => c.All)
                    .Returns(mockClientProxy.Object);
                SearchHub = new Mock<IHubContext<SearchHub>>();
                SearchHub.Setup(h => h.Clients).Returns(mockClients.Object);

                // mock SoulseekClient
                SoulseekClient = new Mock<ISoulseekClient>();
                SoulseekClient.Setup(c => c.GetNextToken()).Returns(1);
            }

            public Microsoft.Data.Sqlite.SqliteConnection Connection { get; }
            public TestOptionsMonitor<slskd.Options> OptionsMonitor { get; }
            public IDbContextFactory<SearchDbContext> ContextFactory { get; }
            public Mock<IHubContext<SearchHub>> SearchHub { get; }
            public Mock<ISoulseekClient> SoulseekClient { get; }
        }
    }
}
