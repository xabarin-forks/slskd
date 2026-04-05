import { tokenPassthroughValue } from '../config';
import api from './api';
import { clearToken, getToken, setToken } from './token';
import type { AxiosError } from 'axios';

export const getSecurityEnabled = async (): Promise<boolean> => {
  return (await api.get('/session/enabled')).data;
};

export const enablePassthrough = (): void => {
  console.debug(
    'enabling token passthrough.  api calls will not be authenticated',
  );
  setToken(sessionStorage, tokenPassthroughValue);
};

export const isLoggedIn = (): boolean => {
  const token = getToken();
  return (
    token !== undefined && token !== null && token !== tokenPassthroughValue
  );
};

interface LoginParams {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export const login = async ({ username, password, rememberMe = false }: LoginParams): Promise<string> => {
  const { token } = (await api.post('/session', { password, username })).data;
  setToken(rememberMe ? localStorage : sessionStorage, token);
  return token;
};

export const logout = (): void => {
  console.debug('removing token from local and session storage');
  clearToken();
};

export const check = async (): Promise<boolean> => {
  try {
    await api.get('/session');
    return true;
  } catch (error) {
    if ((error as AxiosError).response?.status === 401) {
      console.error('session error; not logged in or session has expired');
      logout();
      return false;
    } else {
      throw error;
    }
  }
};
