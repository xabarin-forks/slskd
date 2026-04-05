import React from 'react';
import { Header, Icon, Segment } from 'semantic-ui-react';

interface PlaceholderSegmentProps {
  caption?: React.ReactNode;
  icon?: string;
  size?: 'small' | string;
  [key: string]: any;
}

const PlaceholderSegment: React.FC<PlaceholderSegmentProps> = ({ caption, icon, size, ...rest }) => {
  const className =
    size === 'small' ? 'placeholder-segment-small' : 'placeholder-segment';

  return (
    <Segment
      basic
      className={className}
      placeholder
      {...rest}
    >
      <Header icon>
        <Icon name={icon as any} />
        {caption}
      </Header>
    </Segment>
  );
};

export default PlaceholderSegment;
