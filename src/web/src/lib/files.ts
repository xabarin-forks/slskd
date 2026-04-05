import api from './api';
import type { AxiosResponse } from 'axios';

interface ListParams {
  root: string;
  subdirectory?: string;
}

interface DeleteParams {
  root: string;
  path: string;
}

export const list = async ({ root, subdirectory = '' }: ListParams): Promise<any> => {
  const response = (
    await api.get(`/files/${root}/directories/${btoa(subdirectory)}`)
  ).data;

  return response;
};

export const deleteDirectory = async ({ root, path }: DeleteParams): Promise<AxiosResponse> => {
  const response = await api.delete(`/files/${root}/directories/${btoa(path)}`);

  return response;
};

export const deleteFile = async ({ root, path }: DeleteParams): Promise<AxiosResponse> => {
  const response = await api.delete(`/files/${root}/files/${btoa(path)}`);

  return response;
};
