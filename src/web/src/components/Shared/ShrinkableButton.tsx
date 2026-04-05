import React from 'react';
import { useMediaQuery } from 'react-responsive';
import { Button, Icon, Popup } from 'semantic-ui-react';

interface ShrinkableButtonProps {
  children?: React.ReactNode;
  icon?: string;
  loading?: boolean;
  mediaQuery?: string;
  [key: string]: any;
}

const ShrinkableButton: React.FC<ShrinkableButtonProps> = ({ children, icon, loading, mediaQuery, ...rest }) => {
  const shouldShrink = useMediaQuery({ query: mediaQuery });

  if (!shouldShrink) {
    return (
      <Button {...rest}>
        <Icon
          loading={loading}
          name={icon as any}
        />
        {children}
      </Button>
    );
  }

  return (
    <Popup
      content={children}
      trigger={
        <Button
          icon
          {...rest}
        >
          <Icon
            loading={loading}
            name={icon as any}
          />
        </Button>
      }
    />
  );
};

export default ShrinkableButton;
