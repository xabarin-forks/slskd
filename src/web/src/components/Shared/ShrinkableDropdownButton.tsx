import ShrinkableButton from './ShrinkableButton';
import React from 'react';
import { Button, Dropdown } from 'semantic-ui-react';

interface DropdownOption {
  key?: string | number;
  text?: string;
  value?: any;
  [key: string]: any;
}

interface ShrinkableDropdownButtonProps {
  children?: React.ReactNode;
  color?: any;
  disabled?: boolean;
  hidden?: boolean;
  icon?: string;
  loading?: boolean;
  mediaQuery?: string;
  onChange?: (event: React.SyntheticEvent<HTMLElement>, data: any) => void;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  options?: DropdownOption[];
}

const ShrinkableDropdownButton: React.FC<ShrinkableDropdownButtonProps> = ({
  children,
  color,
  disabled,
  hidden,
  icon,
  loading,
  mediaQuery,
  onChange,
  onClick,
  options,
}) => {
  if (hidden) {
    return null;
  }

  return (
    <Button.Group color={color}>
      <ShrinkableButton
        disabled={disabled}
        icon={icon}
        loading={loading}
        mediaQuery={mediaQuery}
        onClick={onClick}
      >
        {children}
      </ShrinkableButton>
      <Dropdown
        className="button icon"
        disabled={disabled}
        onChange={onChange}
        options={options}
        trigger={null}
      />
    </Button.Group>
  );
};

export default ShrinkableDropdownButton;
