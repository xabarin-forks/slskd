import api from './api';
import type { AxiosResponse } from 'axios';

export interface Conversation {
  username: string;
  messages: ConversationMessage[];
  [key: string]: any;
}

export interface ConversationMessage {
  id: number;
  username: string;
  message: string;
  timestamp: string;
  [key: string]: any;
}

export const getAll = async (): Promise<Conversation[]> => {
  return (await api.get('/conversations')).data;
};

export const get = async ({ username }: { username: string }): Promise<Conversation> => {
  return (await api.get(`/conversations/${encodeURIComponent(username)}`)).data;
};

export const acknowledge = ({ username }: { username: string }): Promise<AxiosResponse> => {
  return api.put(`/conversations/${encodeURIComponent(username)}`);
};

export const send = ({ username, message }: { username: string; message: string }): Promise<AxiosResponse> => {
  return api.post(
    `/conversations/${encodeURIComponent(username)}`,
    JSON.stringify(message),
  );
};

export const remove = ({ username }: { username: string }): Promise<AxiosResponse> => {
  return api.delete(`/conversations/${encodeURIComponent(username)}`);
};
