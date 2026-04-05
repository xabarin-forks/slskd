import api from './api';
import type { AxiosResponse } from 'axios';

export interface UserInfo {
  description: string;
  picture: string | null;
  uploadSlots: number;
  queueLength: number;
  hasFreeUploadSlot: boolean;
  [key: string]: any;
}

export interface UserStatus {
  status: string;
  isPrivileged: boolean;
  [key: string]: any;
}

export interface UserEndpoint {
  ipAddress: string;
  port: number;
  [key: string]: any;
}

export interface BrowseResult {
  directories: any[];
  [key: string]: any;
}

export interface DirectoryContents {
  [key: string]: any;
}

export const getInfo = ({ username }: { username: string }): Promise<AxiosResponse<UserInfo>> => {
  return api.get(`/users/${encodeURIComponent(username)}/info`);
};

export const getStatus = ({ username }: { username: string }): Promise<AxiosResponse<UserStatus>> => {
  return api.get(`/users/${encodeURIComponent(username)}/status`);
};

export const getEndpoint = ({ username }: { username: string }): Promise<AxiosResponse<UserEndpoint>> => {
  return api.get(`/users/${encodeURIComponent(username)}/endpoint`);
};

export const browse = async ({ username }: { username: string }): Promise<BrowseResult> => {
  return (await api.get(`/users/${encodeURIComponent(username)}/browse`)).data;
};

export const getBrowseStatus = ({ username }: { username: string }): Promise<AxiosResponse> => {
  return api.get(`/users/${encodeURIComponent(username)}/browse/status`);
};

export const getDirectoryContents = async ({ username, directory }: { username: string; directory: string }): Promise<DirectoryContents> => {
  return (
    await api.post(`/users/${encodeURIComponent(username)}/directory`, {
      directory,
    })
  ).data;
};
