import React from 'react';
import { Icon } from 'semantic-ui-react';

interface SearchActionIconProps {
  loading: boolean;
  onRemove: () => void;
  onStop: () => void;
  search: {
    state: string;
    [key: string]: any;
  };
  [key: string]: any;
}

const SearchActionIcon: React.FC<SearchActionIconProps> = ({ loading, onRemove, onStop, search, ...props }) => {
  if (loading) {
    return (
      <Icon
        loading
        name="spinner"
        {...props}
      />
    );
  }

  if (search.state.includes('Completed')) {
    return (
      <Icon
        color="red"
        name="trash alternate"
        onClick={() => onRemove()}
        style={{ cursor: 'pointer' }}
      />
    );
  }

  return (
    <Icon
      color="red"
      name="stop circle"
      onClick={() => onStop()}
      style={{ cursor: 'pointer' }}
    />
  );
};

export default SearchActionIcon;
