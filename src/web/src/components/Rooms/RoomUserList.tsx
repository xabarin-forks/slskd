import './Rooms.css';
import React, { useMemo } from 'react';
import { Flag, Icon, List, Popup } from 'semantic-ui-react';

interface RoomUser {
  username: string;
  status: string;
  countryCode?: string;
  self?: boolean;
}

interface RoomUserListProps {
  users: RoomUser[];
}

const getDetails = (user: RoomUser) => {
  return user.countryCode ?? '?';
};

const RoomUserList: React.FC<RoomUserListProps> = ({ users }) => {
  const getFlag = (user: RoomUser) => {
    if (!(user || ({} as RoomUser)).countryCode)
      return (
        <Icon
          className="unknown-user-flag"
          name="question"
        />
      );

    return <Flag name={user.countryCode!.toLowerCase() as any} />;
  };

  const sortedUsers = useMemo(() => {
    const filtered = [...users]
      .sort((a, b) => a.username.localeCompare(b.username))
      .reduce(
        (accumulator, user) => {
          (user.status === 'Online'
            ? accumulator.online
            : accumulator.offline
          ).push(user);
          return accumulator;
        },
        { offline: [] as RoomUser[], online: [] as RoomUser[] },
      );

    return [...filtered.online, ...filtered.offline];
  }, [users]);

  return (
    <List>
      {sortedUsers.map((user) => (
        <List.Item
          className={user.self ? 'room-user-self' : ''}
          key={user.username}
        >
          <List.Content style={{ opacity: user.status === 'Online' ? 1 : 0.5 }}>
            <Popup
              content={getDetails(user)}
              trigger={getFlag(user)}
            />
            {user.username}
          </List.Content>
        </List.Item>
      ))}
    </List>
  );
};

export default RoomUserList;
