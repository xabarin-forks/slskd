import React from 'react';

interface DivProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  hidden?: boolean;
}

const Div: React.FC<DivProps> = ({ children, hidden, ...rest }) => {
  if (hidden) {
    return null;
  }

  return <div {...rest}>{children}</div>;
};

export default Div;
