import SearchStatusIcon from '../SearchStatusIcon';
import SearchActionIcon from './SearchActionIcon';
import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon, Table } from 'semantic-ui-react';

interface Search {
  id: string;
  state: string;
  searchText: string;
  fileCount: number;
  isComplete: boolean;
  lockedFileCount: number;
  responseCount: number;
  startedAt: string;
  endedAt?: string;
  [key: string]: any;
}

interface SearchListRowProps {
  onRemove: (search: Search) => Promise<void> | void;
  onStop: (search: Search) => Promise<void> | void;
  search: Search;
}

const SearchListRow: React.FC<SearchListRowProps> = ({ onRemove, onStop, search }) => {
  const [working, setWorking] = useState(false);
  const location = useLocation();

  const invoke = async (function_: () => Promise<void> | void) => {
    setWorking(true);

    try {
      await function_();
    } catch (error) {
      console.error(error);
    } finally {
      setWorking(false);
    }
  };

  return (
    <Table.Row
      disabled={working}
      style={{ cursor: working ? 'wait' : undefined }}
    >
      <Table.Cell>
        <SearchStatusIcon state={search.state} />
      </Table.Cell>
      <Table.Cell>
        <Link to={`${location.pathname}/${search.id}`}>
          {search.searchText}
        </Link>
      </Table.Cell>
      <Table.Cell>{search.fileCount}</Table.Cell>
      <Table.Cell>
        <Icon
          color="yellow"
          name="lock"
          size="small"
        />
        {search.lockedFileCount}
      </Table.Cell>
      <Table.Cell>{search.responseCount}</Table.Cell>
      <Table.Cell>
        {search.endedAt ? new Date(search.endedAt).toLocaleTimeString() : '-'}
      </Table.Cell>
      <Table.Cell>
        <SearchActionIcon
          loading={working}
          onRemove={() => invoke(() => onRemove(search))}
          onStop={() => invoke(() => onStop(search))}
          search={search}
          style={{ cursor: 'pointer' }}
        />
      </Table.Cell>
    </Table.Row>
  );
};

export default SearchListRow;
