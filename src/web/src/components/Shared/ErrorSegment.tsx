import React from 'react';
import { Header, Icon, Segment } from 'semantic-ui-react';

interface ErrorSegmentProps {
  caption?: React.ReactNode;
  icon?: string;
  suppressPrefix?: boolean;
}

const ErrorSegment: React.FC<ErrorSegmentProps> = ({ caption, icon = 'x', suppressPrefix = false }) => (
  <Segment
    basic
    className="error-segment"
    placeholder
  >
    <Header icon>
      <Icon
        color="red"
        name={icon as any}
      />
      {!suppressPrefix && 'Error: '}
      {caption}
    </Header>
  </Segment>
);

export default ErrorSegment;
