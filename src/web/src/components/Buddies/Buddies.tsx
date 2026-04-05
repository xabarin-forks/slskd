import { urlBase } from '../../config';
import * as users from '../../lib/users';
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Button, Icon, Input, Segment, Table } from 'semantic-ui-react';

const STORAGE_KEY = 'slskd-buddies';

interface BuddyStatus {
  isOnline: boolean;
  status: string;
}

const loadBuddies = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') || [];
  } catch {
    return [];
  }
};

const saveBuddies = (list: string[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
};

const Buddies: React.FC = () => {
  const [buddyList, setBuddyList] = useState<string[]>(loadBuddies);
  const [statuses, setStatuses] = useState<Record<string, BuddyStatus>>({});
  const [newUsername, setNewUsername] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const navigate = useNavigate();

  const refreshStatuses = useCallback(async () => {
    setRefreshing(true);

    const results: Record<string, BuddyStatus> = {};

    await Promise.allSettled(
      buddyList.map(async (username) => {
        try {
          const response = await users.getStatus({ username });
          results[username] = {
            isOnline: (response as any).data?.isOnline ?? false,
            status: (response as any).data?.status ?? 'Offline',
          };
        } catch {
          results[username] = { isOnline: false, status: 'Unknown' };
        }
      }),
    );

    setStatuses(results);
    setRefreshing(false);
  }, [buddyList]);

  useEffect(() => {
    if (buddyList.length > 0) {
      refreshStatuses();
    }

    const interval = window.setInterval(() => {
      if (buddyList.length > 0) {
        refreshStatuses();
      }
    }, 30_000);

    return () => clearInterval(interval);
  }, [buddyList, refreshStatuses]);

  const addBuddy = useCallback(() => {
    const trimmed = newUsername.trim();

    if (!trimmed) return;

    if (buddyList.includes(trimmed)) {
      toast.warning(`${trimmed} is already in your buddy list`);
      return;
    }

    const updated = [...buddyList, trimmed].sort((a, b) =>
      a.toLowerCase().localeCompare(b.toLowerCase()),
    );

    setBuddyList(updated);
    saveBuddies(updated);
    setNewUsername('');
  }, [buddyList, newUsername]);

  const removeBuddy = useCallback(
    (username: string) => {
      const updated = buddyList.filter((b) => b !== username);
      setBuddyList(updated);
      saveBuddies(updated);

      setStatuses((previous) => {
        const next = { ...previous };
        delete next[username];
        return next;
      });
    },
    [buddyList],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Enter') {
        addBuddy();
      }
    },
    [addBuddy],
  );

  const onlineCount = Object.values(statuses).filter((s) => s.isOnline).length;

  const sortedBuddies = [...buddyList].sort((a, b) => {
    const aOnline = statuses[a]?.isOnline ? 0 : 1;
    const bOnline = statuses[b]?.isOnline ? 0 : 1;

    if (aOnline !== bOnline) return aOnline - bOnline;
    return a.toLowerCase().localeCompare(b.toLowerCase());
  });

  return (
    <div className="view">
      <Segment
        raised
        style={{
          alignItems: 'center',
          display: 'flex',
          gap: '0.5em',
          marginTop: 15,
        }}
      >
        <Icon
          name="heart"
          size="big"
        />
        <Input
          action={
            <Button
              color="green"
              content="Add"
              disabled={!newUsername.trim()}
              icon="plus"
              onClick={addBuddy}
            />
          }
          onChange={(_: any, { value }: { value: string }) => setNewUsername(value)}
          onKeyDown={handleKeyDown}
          placeholder="Add username..."
          size="small"
          value={newUsername}
        />
        <Button
          basic
          content="Refresh"
          disabled={refreshing || buddyList.length === 0}
          icon="refresh"
          loading={refreshing}
          onClick={refreshStatuses}
          size="small"
        />
        <span style={{ color: '#888', fontSize: '0.9em', marginLeft: 'auto' }}>
          {onlineCount} of {buddyList.length} online
        </span>
      </Segment>

      {buddyList.length === 0 ? (
        <Segment
          placeholder
          textAlign="center"
        >
          <Icon
            name="heart outline"
            size="huge"
            style={{ color: '#ccc' }}
          />
          <p style={{ color: '#999', marginTop: 10 }}>
            No buddies yet. Add a username above.
          </p>
        </Segment>
      ) : (
        <Table
          compact
          selectable
          size="small"
          unstackable
        >
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell style={{ width: 40 }}>Status</Table.HeaderCell>
              <Table.HeaderCell>Username</Table.HeaderCell>
              <Table.HeaderCell style={{ width: 250 }}>
                Actions
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {sortedBuddies.map((username) => {
              const status = statuses[username];
              const online = status?.isOnline;

              return (
                <Table.Row key={username}>
                  <Table.Cell textAlign="center">
                    <Icon
                      color={online ? 'green' : 'grey'}
                      name="circle"
                      size="small"
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <strong>{username}</strong>
                    <span
                      style={{
                        color: '#999',
                        fontSize: '0.85em',
                        marginLeft: 8,
                      }}
                    >
                      {status ? (online ? 'Online' : 'Offline') : ''}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <Button.Group size="mini">
                      <Button
                        basic
                        icon="folder open"
                        onClick={() =>
                          navigate(
                            `${urlBase}/browse?username=${encodeURIComponent(username)}`,
                          )
                        }
                        title="Browse files"
                      />
                      <Button
                        basic
                        icon="comment"
                        onClick={() =>
                          navigate(
                            `${urlBase}/chat?username=${encodeURIComponent(username)}`,
                          )
                        }
                        title="Send message"
                      />
                      <Button
                        basic
                        icon="user"
                        onClick={() =>
                          navigate(
                            `${urlBase}/users?username=${encodeURIComponent(username)}`,
                          )
                        }
                        title="View profile"
                      />
                      <Button
                        basic
                        color="red"
                        icon="trash"
                        onClick={() => removeBuddy(username)}
                        title="Remove buddy"
                      />
                    </Button.Group>
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table>
      )}
    </div>
  );
};

export default Buddies;
