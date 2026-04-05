import api from './api';

export interface Share {
  id: string;
  [key: string]: any;
}

export const getAll = async (): Promise<Share[]> => {
  return (await api.get('/shares')).data;
};

export const get = async ({ id }: { id?: string } = {}): Promise<Share> => {
  if (!id) throw new Error('unable to get share: id is missing');
  return (await api.get(`/shares/${encodeURIComponent(id)}`)).data;
};

export const browseAll = async (): Promise<any> => {
  return (await api.get('/shares/contents')).data;
};

export const browse = async ({ id }: { id?: string } = {}): Promise<any> => {
  if (!id) throw new Error('unable to get share contents: id is missing');
  return (await api.get(`/shares/${encodeURIComponent(id)}/contents`)).data;
};

export const rescan = async (): Promise<any> => {
  return (await api.put('/shares')).data;
};

export const cancel = async (): Promise<any> => {
  return (await api.delete('/shares')).data;
};
