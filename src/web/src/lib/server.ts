import api from './api';
import type { AxiosResponse } from 'axios';

export interface ServerState {
  state: string;
  username: string;
  [key: string]: any;
}

export const getState = async (): Promise<ServerState> => {
  return (await api.get('/server')).data;
};

export const connect = (): Promise<AxiosResponse> => {
  return api.put('/server');
};

export const disconnect = ({
  message = 'client disconnected from web UI',
}: { message?: string } = {}): Promise<AxiosResponse> => {
  return api.delete('/server', { data: JSON.stringify(message) });
};
