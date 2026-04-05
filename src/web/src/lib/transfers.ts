import api from './api';
import type { AxiosResponse } from 'axios';

export type TransferDirection = 'download' | 'upload';

export interface Transfer {
  username: string;
  id: string;
  state: string;
  [key: string]: any;
}

export interface DownloadFile {
  filename: string;
  size: number;
  [key: string]: any;
}

export const getAll = async ({ direction }: { direction: TransferDirection }): Promise<any[] | undefined> => {
  const response = (
    await api.get(`/transfers/${encodeURIComponent(direction)}s`)
  ).data;

  if (!Array.isArray(response)) {
    console.warn('got non-array response from transfers API', response);
    return undefined;
  }

  return response;
};

export const download = ({ username, files = [] }: { username: string; files?: DownloadFile[] }): Promise<AxiosResponse> => {
  return api.post(
    `/transfers/downloads/${encodeURIComponent(username)}`,
    files,
  );
};

export const cancel = ({ direction, username, id, remove = false }: { direction: TransferDirection; username: string; id: string; remove?: boolean }): Promise<AxiosResponse> => {
  return api.delete(
    `/transfers/${direction}s/${encodeURIComponent(username)}/${encodeURIComponent(id)}?remove=${remove}`,
  );
};

export const clearCompleted = ({ direction }: { direction: TransferDirection }): Promise<AxiosResponse> => {
  return api.delete(`/transfers/${direction}s/all/completed`);
};

// 'Requested'
// 'Queued, Remotely'
// 'Queued, Locally'
// 'Initializing'
// 'InProgress'
// 'Completed, Succeeded'
// 'Completed, Cancelled'
// 'Completed, TimedOut'
// 'Completed, Errored'
// 'Completed, Rejected'

export const getPlaceInQueue = ({ username, id }: { username: string; id: string }): Promise<AxiosResponse> => {
  return api.get(
    `/transfers/downloads/${encodeURIComponent(username)}/${encodeURIComponent(id)}/position`,
  );
};

export const isStateRetryable = (state: string): boolean =>
  state.includes('Completed') && state !== 'Completed, Succeeded';

export const isStateCancellable = (state: string): string | undefined =>
  [
    'InProgress',
    'Requested',
    'Queued',
    'Queued, Remotely',
    'Queued, Locally',
    'Initializing',
  ].find((s) => s === state);

export const isStateRemovable = (state: string): boolean => state.includes('Completed');
