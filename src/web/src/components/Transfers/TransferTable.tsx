import {
  isStateCancellable,
  isStateRemovable,
  isStateRetryable,
} from '../../lib/transfers';
import { formatBytes, getFileName } from '../../lib/util';
import TransferDetails from './TransferDetails';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Button,
  Checkbox,
  Dropdown,
  Icon,
  Input,
  Popup,
  Progress,
  Segment,
  Table,
} from 'semantic-ui-react';

interface TransferFile {
  id: string;
  filename: string;
  size: number;
  username: string;
  state: string;
  direction: string;
  percentComplete: number;
  averageSpeed?: number;
  requestedAt?: string;
  _dirName?: string;
  [key: string]: any;
}

interface DirectoryInfo {
  directory: string;
  files: TransferFile[];
}

interface UserTransfers {
  directories: DirectoryInfo[];
  [key: string]: any;
}

interface ServerState {
  isConnected: boolean;
  [key: string]: any;
}

interface DropdownOption {
  key: string;
  text: string;
  value: string;
}

interface TransferTableProps {
  cancelling: boolean;
  direction: string;
  onCancelAll: (files: TransferFile[]) => void;
  onRemoveAll: (files: TransferFile[]) => void;
  onRetryAll: (files: TransferFile[]) => void;
  removing: boolean;
  retrying: boolean;
  server: ServerState;
  transfers: UserTransfers[];
}

const getColor = (state: string): string | null => {
  if (state === 'InProgress') return 'blue';
  if (state === 'Completed, Succeeded') return 'green';
  if (state === 'Initializing') return 'teal';
  if (state?.includes('Queued') || state === 'Requested') return null;
  return 'red';
};

const stateFilterOptions: DropdownOption[] = [
  { key: 'all', text: 'All States', value: 'all' },
  { key: 'active', text: 'Active', value: 'active' },
  { key: 'queued', text: 'Queued', value: 'queued' },
  { key: 'succeeded', text: 'Succeeded', value: 'succeeded' },
  { key: 'failed', text: 'Failed', value: 'failed' },
];

const isActive = (state: string): boolean => state === 'InProgress' || state === 'Initializing';
const isQueued = (state: string): boolean => state?.includes('Queued') || state === 'Requested';
const isSucceeded = (state: string): boolean => state === 'Completed, Succeeded';
const isFailed = (state: string): boolean =>
  state?.includes('Completed') && state !== 'Completed, Succeeded';

const matchesStateFilter = (state: string, filter: string): boolean => {
  if (filter === 'all') return true;
  if (filter === 'active') return isActive(state);
  if (filter === 'queued') return isQueued(state);
  if (filter === 'succeeded') return isSucceeded(state);
  if (filter === 'failed') return isFailed(state);
  return true;
};

const formatSpeed = (speed: number | undefined): string => {
  if (!speed || speed === 0) return '';
  return formatBytes(speed, 1) + '/s';
};

const TransferTable: React.FC<TransferTableProps> = ({
  cancelling,
  direction,
  onCancelAll,
  onRemoveAll,
  onRetryAll,
  removing,
  retrying,
  server,
  transfers,
}) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sortColumn, setSortColumn] = useState('requestedAt');
  const [sortDirection, setSortDirection] = useState<'ascending' | 'descending'>('descending');
  const [stateFilter, setStateFilter] = useState('all');
  const [usernameFilter, setUsernameFilter] = useState('');
  const [textFilter, setTextFilter] = useState('');

  // flatten all transfers into a single list of files
  const allFiles = useMemo((): TransferFile[] => {
    if (!transfers || !Array.isArray(transfers)) return [];

    return transfers.reduce((accumulator: TransferFile[], user) => {
      if (!user.directories) return accumulator;
      const files = user.directories.reduce(
        (directoryAccumulator: TransferFile[], directory) => {
          return directoryAccumulator.concat(
            (directory.files || []).map((f) => ({
              ...f,
              _dirName: directory.directory,
            })),
          );
        },
        [],
      );
      return accumulator.concat(files);
    }, []);
  }, [transfers]);

  // get unique usernames for filter dropdown
  const usernames = useMemo(() => {
    const names = [...new Set(allFiles.map((f) => f.username))].sort();
    return [
      { key: '', text: 'All Users', value: '' },
      ...names.map((n) => ({ key: n, text: n, value: n })),
    ];
  }, [allFiles]);

  // filter
  const filteredFiles = useMemo(() => {
    return allFiles.filter((f) => {
      if (!matchesStateFilter(f.state, stateFilter)) return false;
      if (usernameFilter && f.username !== usernameFilter) return false;
      if (
        textFilter &&
        !getFileName(f.filename)
          ?.toLowerCase()
          .includes(textFilter.toLowerCase())
      )
        return false;
      return true;
    });
  }, [allFiles, stateFilter, textFilter, usernameFilter]);

  // sort
  const sortedFiles = useMemo(() => {
    const sorted = [...filteredFiles].sort((a, b) => {
      let aValue: any = a[sortColumn];
      let bValue: any = b[sortColumn];

      if (sortColumn === 'filename') {
        aValue = getFileName(aValue || '');
        bValue = getFileName(bValue || '');
      }

      if (typeof aValue === 'string') return aValue.localeCompare(bValue || '');
      if (aValue == null) return 1;
      if (bValue == null) return -1;
      return aValue - bValue;
    });

    return sortDirection === 'descending' ? sorted.reverse() : sorted;
  }, [filteredFiles, sortColumn, sortDirection]);

  const handleSort = useCallback(
    (column: string) => {
      if (sortColumn === column) {
        setSortDirection((d) =>
          d === 'ascending' ? 'descending' : 'ascending',
        );
      } else {
        setSortColumn(column);
        setSortDirection('ascending');
      }
    },
    [sortColumn],
  );

  const toggleSelect = useCallback((id: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(
    (checked: boolean) => {
      if (checked) {
        setSelected(new Set(sortedFiles.map((f) => f.id)));
      } else {
        setSelected(new Set());
      }
    },
    [sortedFiles],
  );

  const selectedFiles = useMemo(() => {
    return sortedFiles.filter((f) => selected.has(f.id));
  }, [selected, sortedFiles]);

  const selectedRetryable = selectedFiles.filter((f) =>
    isStateRetryable(f.state),
  );
  const selectedCancellable = selectedFiles.filter((f) =>
    isStateCancellable(f.state),
  );
  const selectedRemovable = selectedFiles.filter((f) =>
    isStateRemovable(f.state),
  );

  const working = retrying || cancelling || removing;
  const allSelected =
    sortedFiles.length > 0 && selected.size === sortedFiles.length;

  const headerCell = (column: string, label: string, width?: string) => (
    <Table.HeaderCell
      onClick={() => handleSort(column)}
      sorted={sortColumn === column ? sortDirection : undefined}
      style={width ? { minWidth: width, width } : {}}
    >
      {label}
    </Table.HeaderCell>
  );

  return (
    <>
      {/* Filters */}
      <Segment
        raised
        style={{
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.5em',
          marginTop: 15,
        }}
      >
        <Icon
          name={direction as any}
          size="big"
        />
        <Input
          icon="search"
          onChange={(_: any, { value }: any) => setTextFilter(value)}
          placeholder="Filter filename..."
          size="small"
          style={{ width: 200 }}
          value={textFilter}
        />
        <Dropdown
          compact
          onChange={(_: any, { value }: any) => setStateFilter(value)}
          options={stateFilterOptions}
          selection
          style={{ minWidth: 130 }}
          value={stateFilter}
        />
        <Dropdown
          compact
          onChange={(_: any, { value }: any) => setUsernameFilter(value)}
          options={usernames}
          placeholder="All Users"
          search
          selection
          style={{ minWidth: 150 }}
          value={usernameFilter}
        />
        <span style={{ color: '#888', fontSize: '0.9em', marginLeft: 'auto' }}>
          {filteredFiles.length} of {allFiles.length} transfers
        </span>
      </Segment>

      {/* Bulk actions */}
      {selectedFiles.length > 0 && (
        <Segment
          secondary
          style={{
            alignItems: 'center',
            display: 'flex',
            gap: '0.5em',
            padding: '8px 14px',
          }}
        >
          <span style={{ fontWeight: 'bold', marginRight: 8 }}>
            {selectedFiles.length} selected
          </span>
          {direction === 'download' && selectedRetryable.length > 0 && (
            <Button
              color="green"
              content={`Retry (${selectedRetryable.length})`}
              disabled={working || !server?.isConnected}
              icon="redo"
              loading={retrying}
              onClick={() => onRetryAll(selectedRetryable)}
              size="mini"
            />
          )}
          {selectedCancellable.length > 0 && (
            <Button
              color="red"
              content={`Cancel (${selectedCancellable.length})`}
              disabled={working}
              icon="x"
              loading={cancelling}
              onClick={() => onCancelAll(selectedCancellable)}
              size="mini"
            />
          )}
          {selectedRemovable.length > 0 && (
            <Button
              content={`Remove (${selectedRemovable.length})`}
              disabled={working}
              icon="trash alternate"
              loading={removing}
              onClick={() => onRemoveAll(selectedRemovable)}
              size="mini"
            />
          )}
          <Button
            basic
            content="Clear Selection"
            onClick={() => setSelected(new Set())}
            size="mini"
            style={{ marginLeft: 'auto' }}
          />
        </Segment>
      )}

      {/* Table */}
      <Table
        compact
        selectable
        size="small"
        sortable
        style={{ marginTop: 0 }}
        unstackable
      >
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell style={{ width: 30 }}>
              <Checkbox
                checked={allSelected}
                fitted
                indeterminate={selected.size > 0 && !allSelected}
                onChange={(_: any, { checked }: any) => toggleSelectAll(checked)}
              />
            </Table.HeaderCell>
            {headerCell('username', 'User', '120px')}
            {headerCell('filename', 'File')}
            {headerCell('state', 'State', '160px')}
            {headerCell('percentComplete', 'Progress', '130px')}
            {headerCell('size', 'Size', '90px')}
            {headerCell('averageSpeed', 'Speed', '90px')}
            <Table.HeaderCell style={{ width: 30 }} />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {sortedFiles.map((f) => {
            const color = getColor(f.state);
            return (
              <Table.Row
                key={f.id}
                style={{ cursor: 'pointer' }}
              >
                <Table.Cell>
                  <Checkbox
                    checked={selected.has(f.id)}
                    fitted
                    onChange={() => toggleSelect(f.id)}
                  />
                </Table.Cell>
                <Table.Cell style={{ fontSize: '0.85em' }}>
                  {f.username}
                </Table.Cell>
                <Table.Cell
                  style={{ fontSize: '0.85em', wordBreak: 'break-all' }}
                >
                  {getFileName(f.filename)}
                </Table.Cell>
                <Table.Cell>
                  {color ? (
                    <span
                      style={{
                        color: `var(--semantic-${color}, ${color})`,
                        fontSize: '0.85em',
                        fontWeight: 500,
                      }}
                    >
                      {f.state}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.85em' }}>{f.state}</span>
                  )}
                </Table.Cell>
                <Table.Cell>
                  {f.state === 'InProgress' ? (
                    <Progress
                      color="blue"
                      percent={Math.round(f.percentComplete)}
                      progress
                      size="tiny"
                      style={{ margin: 0 }}
                    />
                  ) : f.state === 'Completed, Succeeded' ? (
                    <Icon
                      color="green"
                      name="check"
                    />
                  ) : null}
                </Table.Cell>
                <Table.Cell
                  style={{ fontSize: '0.85em', whiteSpace: 'nowrap' }}
                >
                  {formatBytes(f.size, 1)}
                </Table.Cell>
                <Table.Cell
                  style={{ fontSize: '0.85em', whiteSpace: 'nowrap' }}
                >
                  {formatSpeed(f.averageSpeed)}
                </Table.Cell>
                <Table.Cell>
                  <Popup
                    content={<TransferDetails file={f} />}
                    on="click"
                    position="left center"
                    style={{ maxWidth: 600 }}
                    trigger={
                      <Icon
                        color="grey"
                        link
                        name="info circle"
                        size="small"
                      />
                    }
                    wide="very"
                  />
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table>
    </>
  );
};

export default TransferTable;
