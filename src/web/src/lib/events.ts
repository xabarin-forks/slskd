import api from './api';

export interface Event {
  id: number;
  [key: string]: any;
}

interface ListParams {
  offset: number;
  limit: number;
}

interface ListResult {
  events: Event[];
  totalCount: string | undefined;
}

export const list = async ({ offset, limit }: ListParams): Promise<ListResult> => {
  const response = await api.get(`/events?offset=${offset}&limit=${limit}`);

  const events: Event[] = response.data;
  const totalCount = response.headers['x-total-count'] as string | undefined;

  return { events, totalCount };
};
