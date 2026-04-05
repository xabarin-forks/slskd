import React from 'react';
import { Loader, Segment } from 'semantic-ui-react';

interface LoaderSegmentProps {
  children?: React.ReactNode;
  size?: 'mini' | 'tiny' | 'small' | 'medium' | 'large' | 'big' | 'huge' | 'massive';
  [key: string]: any;
}

const LoaderSegment: React.FC<LoaderSegmentProps> = ({ children, size = 'big', ...props }) => (
  <Segment
    basic
    className="loader-segment"
    placeholder
  >
    <Loader
      active
      size={size}
      {...props}
    >
      {children}
    </Loader>
  </Segment>
);

export default LoaderSegment;
