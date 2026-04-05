import './Transfers.css';
import * as transfersLibrary from '../../lib/transfers';
import type { TransferDirection } from '../../lib/transfers';
import { LoaderSegment, PlaceholderSegment } from '../Shared';
import TransferTable from './TransferTable';
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';

interface TransfersProps {
  direction: TransferDirection;
  server?: any;
}

interface TransferFile {
  id: string;
  filename: string;
  size: number;
  username: string;
  [key: string]: any;
}

const Transfers: React.FC<TransfersProps> = ({ direction, server }) => {
  const [connecting, setConnecting] = useState(true);
  const [transfers, setTransfers] = useState<any[]>([]);

  const [retrying, setRetrying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [removing, setRemoving] = useState(false);

  const fetch = async () => {
    try {
      const response = await transfersLibrary.getAll({ direction });
      setTransfers(response ?? []);
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data ?? error?.message ?? error);
    }
  };

  useEffect(() => {
    setConnecting(true);

    const init = async () => {
      await fetch();
      setConnecting(false);
    };

    init();
    const interval = window.setInterval(fetch, 1_000);

    return () => {
      clearInterval(interval);
    };
  }, [direction]); // eslint-disable-line react-hooks/exhaustive-deps

  useMemo(() => {
    setConnecting(true);
  }, [direction]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = async ({ file, suppressStateChange = false }: { file: TransferFile; suppressStateChange?: boolean }) => {
    const { filename, size, username } = file;

    try {
      if (!suppressStateChange) setRetrying(true);
      await transfersLibrary.download({
        files: [{ filename, size }],
        username,
      });
      if (!suppressStateChange) setRetrying(false);
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data ?? error?.message ?? error);
      if (!suppressStateChange) setRetrying(false);
    }
  };

  const retryAll = async (transfersToRetry: TransferFile[]) => {
    setRetrying(true);
    await Promise.all(
      transfersToRetry.map((file) =>
        retry({ file, suppressStateChange: true }),
      ),
    );
    setRetrying(false);
  };

  const cancel = async ({ file, suppressStateChange = false }: { file: TransferFile; suppressStateChange?: boolean }) => {
    const { id, username } = file;

    try {
      if (!suppressStateChange) setCancelling(true);
      await transfersLibrary.cancel({ direction, id, username });
      if (!suppressStateChange) setCancelling(false);
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data ?? error?.message ?? error);
      if (!suppressStateChange) setCancelling(false);
    }
  };

  const cancelAll = async (transfersToCancel: TransferFile[]) => {
    setCancelling(true);
    await Promise.all(
      transfersToCancel.map((file) =>
        cancel({ file, suppressStateChange: true }),
      ),
    );
    setCancelling(false);
  };

  const remove = async ({ file, suppressStateChange = false }: { file: TransferFile; suppressStateChange?: boolean }) => {
    const { id, username } = file;

    try {
      if (!suppressStateChange) setRemoving(true);
      await transfersLibrary.cancel({ direction, id, remove: true, username });
      if (!suppressStateChange) setRemoving(false);
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data ?? error?.message ?? error);
      if (!suppressStateChange) setRemoving(false);
    }
  };

  const removeAll = async (transfersToRemove: TransferFile[]) => {
    setRemoving(true);
    await Promise.all(
      transfersToRemove.map((file) =>
        remove({ file, suppressStateChange: true }),
      ),
    );
    setRemoving(false);
  };

  if (connecting) {
    return <LoaderSegment />;
  }

  if (!transfers || transfers.length === 0) {
    return (
      <PlaceholderSegment
        caption={`No ${direction}s to display`}
        icon={direction}
      />
    );
  }

  return (
    <TransferTable
      cancelling={cancelling}
      direction={direction}
      onCancelAll={cancelAll}
      onRemoveAll={removeAll}
      onRetryAll={retryAll}
      removing={removing}
      retrying={retrying}
      server={server}
      transfers={transfers}
    />
  );
};

export default Transfers;
