import api from './api';
import type { AxiosResponse } from 'axios';

export interface ApplicationState {
  isConnected: boolean;
  state: string;
  pendingReconnect: boolean;
  [key: string]: any;
}

export interface VersionInfo {
  version: string;
  isUpdateAvailable: boolean;
  [key: string]: any;
}

export const getState = async (): Promise<ApplicationState> => {
  return (await api.get('/application')).data;
};

export const restart = async (): Promise<AxiosResponse> => {
  return api.put('/application');
};

export const shutdown = async (): Promise<AxiosResponse> => {
  return api.delete('/application');
};

interface GetVersionParams {
  forceCheck?: boolean;
}

export const getVersion = async ({ forceCheck = false }: GetVersionParams): Promise<VersionInfo> => {
  return (await api.get(`/application/version/latest?forceCheck=${forceCheck}`))
    .data;
};
