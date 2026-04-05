import api from './api';
import type { AxiosResponse } from 'axios';

export interface Room {
  name: string;
  userCount: number;
  [key: string]: any;
}

export interface RoomMessage {
  username: string;
  message: string;
  timestamp: string;
  [key: string]: any;
}

export interface RoomUser {
  username: string;
  [key: string]: any;
}

export const getAvailable = async (): Promise<Room[] | undefined> => {
  const response = (await api.get('/rooms/available')).data;

  if (!Array.isArray(response)) {
    console.warn('got non-array response from rooms API', response);
    return undefined;
  }

  return response;
};

export const getJoined = async (): Promise<Room[] | undefined> => {
  const response = (await api.get('/rooms/joined')).data;

  if (!Array.isArray(response)) {
    console.warn('got non-array response from rooms API', response);
    return undefined;
  }

  return response;
};

export const getMessages = async ({ roomName }: { roomName: string }): Promise<RoomMessage[] | undefined> => {
  const response = (
    await api.get(`/rooms/joined/${encodeURIComponent(roomName)}/messages`)
  ).data;

  if (!Array.isArray(response)) {
    console.warn('got non-array response from rooms API', response);
    return undefined;
  }

  return response;
};

export const getUsers = async ({ roomName }: { roomName: string }): Promise<RoomUser[] | undefined> => {
  const response = (
    await api.get(`/rooms/joined/${encodeURIComponent(roomName)}/users`)
  ).data;

  if (!Array.isArray(response)) {
    console.warn('got non-array response from rooms API', response);
    return undefined;
  }

  return response;
};

export const join = async ({ roomName }: { roomName: string }): Promise<AxiosResponse> => {
  return api.post('/rooms/joined', roomName);
};

export const leave = async ({ roomName }: { roomName: string }): Promise<AxiosResponse> => {
  return api.delete(`/rooms/joined/${encodeURIComponent(roomName)}`);
};

export const sendMessage = async ({ roomName, message }: { roomName: string; message: string }): Promise<AxiosResponse> => {
  return api.post(
    `/rooms/joined/${encodeURIComponent(roomName)}/messages`,
    JSON.stringify(message),
  );
};
