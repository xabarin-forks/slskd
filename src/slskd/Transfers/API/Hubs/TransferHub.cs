// <copyright file="TransferHub.cs" company="JP Dillingham">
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

namespace slskd.Transfers.API
{
    using System.Threading.Tasks;
    using Microsoft.AspNetCore.Authorization;
    using Microsoft.AspNetCore.SignalR;
    using slskd.Transfers.Downloads;
    using TransferEntity = slskd.Transfers.Transfer;

    public static class TransferHubMethods
    {
        public static readonly string List = "LIST";
        public static readonly string Enqueued = "ENQUEUED";
        public static readonly string Update = "UPDATE";
        public static readonly string Progress = "PROGRESS";
        public static readonly string Completed = "COMPLETED";
        public static readonly string Failed = "FAILED";
    }

    /// <summary>
    ///     Extension methods for the transfer SignalR hub.
    /// </summary>
    public static class TransferHubExtensions
    {
        /// <summary>
        ///     Broadcast that a transfer has been enqueued.
        /// </summary>
        /// <param name="hub">The hub.</param>
        /// <param name="transfer">The transfer to broadcast.</param>
        /// <returns>The operation context.</returns>
        public static Task BroadcastEnqueuedAsync(this IHubContext<TransferHub> hub, TransferEntity transfer)
        {
            return hub.Clients.All.SendAsync(TransferHubMethods.Enqueued, transfer);
        }

        /// <summary>
        ///     Broadcast a state change update for a transfer.
        /// </summary>
        /// <param name="hub">The hub.</param>
        /// <param name="transfer">The transfer to broadcast.</param>
        /// <returns>The operation context.</returns>
        public static Task BroadcastUpdateAsync(this IHubContext<TransferHub> hub, TransferEntity transfer)
        {
            return hub.Clients.All.SendAsync(TransferHubMethods.Update, transfer);
        }

        /// <summary>
        ///     Broadcast a progress update for a transfer.
        /// </summary>
        /// <param name="hub">The hub.</param>
        /// <param name="transfer">The transfer to broadcast.</param>
        /// <returns>The operation context.</returns>
        public static Task BroadcastProgressAsync(this IHubContext<TransferHub> hub, TransferEntity transfer)
        {
            return hub.Clients.All.SendAsync(TransferHubMethods.Progress, transfer);
        }

        /// <summary>
        ///     Broadcast that a transfer has completed successfully.
        /// </summary>
        /// <param name="hub">The hub.</param>
        /// <param name="transfer">The transfer to broadcast.</param>
        /// <returns>The operation context.</returns>
        public static Task BroadcastCompletedAsync(this IHubContext<TransferHub> hub, TransferEntity transfer)
        {
            return hub.Clients.All.SendAsync(TransferHubMethods.Completed, transfer);
        }

        /// <summary>
        ///     Broadcast that a transfer has failed.
        /// </summary>
        /// <param name="hub">The hub.</param>
        /// <param name="transfer">The transfer to broadcast.</param>
        /// <returns>The operation context.</returns>
        public static Task BroadcastFailedAsync(this IHubContext<TransferHub> hub, TransferEntity transfer)
        {
            return hub.Clients.All.SendAsync(TransferHubMethods.Failed, transfer);
        }
    }

    /// <summary>
    ///     The transfer SignalR hub.
    /// </summary>
    [Authorize(Policy = AuthPolicy.Any)]
    public class TransferHub : Hub
    {
        public TransferHub(
            IDownloadService downloadService)
        {
            Downloads = downloadService;
        }

        private IDownloadService Downloads { get; }

        public override async Task OnConnectedAsync()
        {
            var downloads = Downloads.List();
            await Clients.Caller.SendAsync(TransferHubMethods.List, downloads);
        }
    }
}
