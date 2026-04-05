import { apiBaseUrl } from '../config';
import { clearToken, getToken, isPassthroughEnabled } from './token';
import axios, { type AxiosInstance, type InternalAxiosRequestConfig, type AxiosResponse, type AxiosError } from 'axios';

axios.defaults.baseURL = apiBaseUrl;

const api: AxiosInstance = axios.create({
  withCredentials: true,
});

api.interceptors.request.use((config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
  const token = getToken();

  config.headers['Content-Type'] = 'application/json';

  if (!isPassthroughEnabled() && token) {
    config.headers.Authorization = 'Bearer ' + token;
  }

  return config;
});

api.interceptors.response.use(
  (response: AxiosResponse): AxiosResponse => {
    return response;
  },
  (error: AxiosError): Promise<never> => {
    if (
      error.response?.status === 401 &&
      !['/session', '/server', '/application'].includes(
        (error.response?.config as InternalAxiosRequestConfig)?.url ?? '',
      )
    ) {
      console.debug('received 401 from api route, logging out');
      clearToken();
      window.location.reload();

      return Promise.reject(error);
    } else {
      return Promise.reject(error);
    }
  },
);

export default api;
