import React from 'react';

interface SwitchProps {
  children?: React.ReactNode;
  [key: string]: any;
}

const Switch: React.FC<SwitchProps> = ({ children, ...rest }) => {
  const values = Object.values(rest);

  for (const value of values) {
    if (value) return value;
  }

  return <>{children}</>;
};

export default Switch;
