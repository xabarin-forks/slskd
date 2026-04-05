import { deleteDirectory, deleteFile, list } from '../../../lib/files';
import { formatBytes, formatDate } from '../../../lib/util';
import { LoaderSegment } from '../../Shared';
import React, { useEffect, useState } from 'react';
import { Header, Icon, Modal, Table } from 'semantic-ui-react';

interface FileEntry {
  fullName: string;
  length?: number;
  modifiedAt?: string;
  name: string;
  [key: string]: any;
}

interface DirectoryEntry {
  fullName: string;
  modifiedAt?: string;
  name: string;
  [key: string]: any;
}

interface DirectoryResult {
  directories: DirectoryEntry[];
  files: FileEntry[];
}

interface FileRowProps {
  fullName: string;
  length?: number;
  modifiedAt?: string;
  name: string;
  remoteFileManagement: boolean;
  root: string;
  subdirectory: string[];
}

const FileRow: React.FC<FileRowProps> = ({
  fullName,
  length,
  modifiedAt,
  name,
  remoteFileManagement,
  root,
  subdirectory,
}) => (
  <Table.Row key={fullName}>
    <Table.Cell>
      <Icon name="file outline" />
      {name}
    </Table.Cell>
    <Table.Cell>{modifiedAt ? formatDate(modifiedAt) : ''}</Table.Cell>
    <Table.Cell>{length ? formatBytes(length) : ''}</Table.Cell>
    <Table.Cell>
      {remoteFileManagement ? (
        <Modal
          actions={[
            'Cancel',
            {
              content: 'Delete',
              key: 'done',
              negative: true,
              onClick: async () => {
                await deleteFile({
                  path: `${subdirectory.join('/')}/${fullName}`,
                  root,
                });
                (fetch as any)();
              },
            },
          ]}
          centered
          content={`Are you sure you want to delete file '${fullName}'?`}
          header={
            <Header
              content="Confirm File Delete"
              icon="trash alternate"
            />
          }
          size="small"
          trigger={
            <Icon
              color="red"
              name="trash alternate"
              style={{ cursor: 'pointer' }}
            />
          }
        />
      ) : null}
    </Table.Cell>
  </Table.Row>
);

interface DirectoryRowProps {
  deletable?: boolean;
  fullName: string;
  modifiedAt?: string;
  name: string;
  onClick?: () => void;
  remoteFileManagement: boolean;
  root: string;
  subdirectory: string[];
}

const DirectoryRow: React.FC<DirectoryRowProps> = ({
  deletable = true,
  fullName,
  modifiedAt,
  name,
  onClick = () => {},
  remoteFileManagement,
  root,
  subdirectory,
}) => (
  <Table.Row key={name}>
    <Table.Cell
      onClick={onClick}
      style={{ cursor: 'pointer' }}
    >
      <Icon name="folder" />
      {name}
    </Table.Cell>
    <Table.Cell>{modifiedAt ? formatDate(modifiedAt) : ''}</Table.Cell>
    <Table.Cell />
    <Table.Cell>
      {remoteFileManagement && deletable ? (
        <Modal
          actions={[
            'Cancel',
            {
              content: 'Delete',
              key: 'done',
              negative: true,
              onClick: async () => {
                await deleteDirectory({
                  path: `${subdirectory.join('/')}/${fullName}`,
                  root,
                });
                (fetch as any)();
              },
            },
          ]}
          centered
          content={`Are you sure you want to delete directory '${fullName}'?`}
          header={
            <Header
              content="Confirm Directory Delete"
              icon="trash alternate"
            />
          }
          size="small"
          trigger={
            <Icon
              color="red"
              name="trash alternate"
              style={{ cursor: 'pointer' }}
            />
          }
        />
      ) : (
        ''
      )}
    </Table.Cell>
  </Table.Row>
);

interface ExplorerProps {
  remoteFileManagement: boolean;
  root: string;
}

const Explorer: React.FC<ExplorerProps> = ({ remoteFileManagement, root }) => {
  const [directory, setDirectory] = useState<DirectoryResult>({ directories: [], files: [] });
  const [subdirectory, setSubdirectory] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortColumn, setSortColumn] = useState('name');
  const [sortDirection, setSortDirection] = useState<'ascending' | 'descending'>('ascending');

  const fetch = async () => {
    setLoading(true);
    const directoryResult = await list({
      root,
      subdirectory: subdirectory.join('/'),
    });
    setDirectory(directoryResult);
    setLoading(false);
  };

  useEffect(() => {
    fetch();
  }, [subdirectory]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSubdirectory([]);
  }, [root]);

  const select = ({ path }: { path: string }) => {
    setSubdirectory([...subdirectory, path]);
  };

  const upOneSubdirectory = () => {
    const copy = [...subdirectory];
    copy.pop();
    setSubdirectory(copy);
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(
        sortDirection === 'ascending' ? 'descending' : 'ascending',
      );
    } else {
      setSortColumn(column);
      setSortDirection('ascending');
    }
  };

  const sortItems = <T extends { name: string; modifiedAt?: string }>(items: T[]): T[] => {
    if (!items || items.length === 0) return items;

    return [...items].sort((a, b) => {
      let compareValue = 0;

      if (sortColumn === 'name') {
        compareValue = a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: 'base',
        });
      } else if (sortColumn === 'date') {
        const dateA = a.modifiedAt ? new Date(a.modifiedAt) : new Date(0);
        const dateB = b.modifiedAt ? new Date(b.modifiedAt) : new Date(0);
        compareValue = dateA.getTime() - dateB.getTime();
      }

      return sortDirection === 'ascending' ? compareValue : -compareValue;
    });
  };

  if (loading) {
    return <LoaderSegment />;
  }

  const total = (directory?.directories?.length ?? 0) + (directory?.files?.length ?? 0);
  const sortedDirectories = sortItems(directory?.directories);
  const sortedFiles = sortItems(directory?.files);

  return (
    <>
      <Header
        className="explorer-working-directory"
        size="small"
      >
        <Icon name="folder open" />
        {'/' + root + '/' + subdirectory.join('/')}
      </Header>
      <Table
        className="unstackable"
        size="large"
      >
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell
              className="explorer-list-name"
              onClick={() => handleSort('name')}
              style={{ cursor: 'pointer' }}
            >
              Name
              {sortColumn === 'name' && (
                <Icon
                  name={
                    sortDirection === 'ascending'
                      ? 'chevron up'
                      : 'chevron down'
                  }
                />
              )}
            </Table.HeaderCell>
            <Table.HeaderCell
              className="explorer-list-date"
              onClick={() => handleSort('date')}
              style={{ cursor: 'pointer' }}
            >
              Date Modified
              {sortColumn === 'date' && (
                <Icon
                  name={
                    sortDirection === 'ascending'
                      ? 'chevron up'
                      : 'chevron down'
                  }
                />
              )}
            </Table.HeaderCell>
            <Table.HeaderCell className="explorer-list-size">
              Size
            </Table.HeaderCell>
            <Table.HeaderCell className="explorer-list-action" />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {total === 0 ? (
            <Table.Row>
              <Table.Cell
                colSpan={99}
                style={{
                  opacity: 0.5,
                  padding: '10px !important',
                  textAlign: 'center',
                }}
              >
                No files or directories
              </Table.Cell>
            </Table.Row>
          ) : (
            <>
              {subdirectory.length > 0 && (
                <DirectoryRow
                  deletable={false}
                  fullName=".."
                  name=".."
                  onClick={upOneSubdirectory}
                  remoteFileManagement={remoteFileManagement}
                  root={root}
                  subdirectory={subdirectory}
                />
              )}
              {sortedDirectories?.map((d) => (
                <DirectoryRow
                  key={d.name}
                  onClick={() => select({ path: d.name })}
                  remoteFileManagement={remoteFileManagement}
                  root={root}
                  subdirectory={subdirectory}
                  {...d}
                />
              ))}
              {sortedFiles?.map((f) => (
                <FileRow
                  key={f.name}
                  remoteFileManagement={remoteFileManagement}
                  root={root}
                  subdirectory={subdirectory}
                  {...f}
                />
              ))}
            </>
          )}
        </Table.Body>
      </Table>
    </>
  );
};

export default Explorer;
