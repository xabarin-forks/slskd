import React from 'react';

interface AppState {
  [key: string]: any;
}

const AppContext = React.createContext<AppState | undefined>(undefined);

export default AppContext;
