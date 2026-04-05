declare global {
  interface Window {
    urlBase: string;
    port?: number;
  }
}

const urlBase: string = (window.urlBase === '/' ? '' : window.urlBase) || '';
const developmentPort: number = window.port ?? 5_030;
const rootUrl: string =
  import.meta.env.MODE === 'production'
    ? urlBase
    : `http://localhost:${developmentPort}${urlBase}`;
const apiBaseUrl: string = `${rootUrl}/api/v0`;
const hubBaseUrl: string = `${rootUrl}/hub`;
const tokenKey: string = 'slskd-token';
const tokenPassthroughValue: string = 'n/a';
const activeChatKey: string = 'slskd-active-chat';
const activeRoomKey: string = 'slskd-active-room';
const activeUserInfoKey: string = 'slskd-active-user';

export {
  activeChatKey,
  activeRoomKey,
  activeUserInfoKey,
  apiBaseUrl,
  hubBaseUrl,
  rootUrl,
  tokenKey,
  tokenPassthroughValue,
  urlBase,
};
