import React from 'react';
import { List } from 'semantic-ui-react';

interface DirectoryNode {
  name: string;
  locked?: boolean;
  children?: DirectoryNode[];
  [key: string]: any;
}

interface DirectoryTreeProps {
  onSelect: (event: React.MouseEvent, value: DirectoryNode) => void;
  selectedDirectoryName?: string;
  tree: DirectoryNode[];
}

const subtree = (
  root: DirectoryNode[] | undefined,
  selectedDirectoryName: string | undefined,
  onSelect: (event: React.MouseEvent, value: DirectoryNode) => void,
): React.ReactNode => {
  return (root || []).map((d) => {
    const selected = d.name === selectedDirectoryName;
    // const dimIfLocked = { opacity: d.locked ? 0.5 : 1 };

    return (
      <List
        className="browse-folderlist-list"
        key={d.name}
      >
        <List.Item>
          <List.Icon
            className={
              'browse-folderlist-icon' +
              (selected ? ' selected' : '') +
              (d.locked ? ' locked' : '')
            }
            name={
              d.locked === true ? 'lock' : selected ? 'folder open' : 'folder'
            }
          />
          <List.Content>
            <List.Header
              className={
                'browse-folderlist-header' +
                (selected ? ' selected' : '') +
                (d.locked ? ' locked' : '')
              }
              onClick={(event: React.MouseEvent) => onSelect(event, d)}
            >
              {d.name.split('\\').pop()!.split('/').pop()}
            </List.Header>
            <List.List>
              {subtree(d.children, selectedDirectoryName, onSelect)}
            </List.List>
          </List.Content>
        </List.Item>
      </List>
    );
  });
};

const DirectoryTree: React.FC<DirectoryTreeProps> = ({ onSelect, selectedDirectoryName, tree }) =>
  subtree(tree, selectedDirectoryName, onSelect) as React.ReactElement;

export default DirectoryTree;
