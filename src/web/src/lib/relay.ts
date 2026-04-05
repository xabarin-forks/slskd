import api from './api';
import type { AxiosResponse } from 'axios';

export const connect = (): Promise<AxiosResponse> => {
  return api.put('/relay');
};

export const disconnect = (): Promise<AxiosResponse> => {
  return api.delete('/relay');
};
