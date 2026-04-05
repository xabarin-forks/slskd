import './Rooms.css';
import RoomJoinModal from './RoomJoinModal';
import React from 'react';
import { Button, Icon, Menu } from 'semantic-ui-react';

interface RoomMenuProps {
  active: string;
  joined: string[];
  onRoomChange: (name: string) => void;
  joinRoom: (roomName: string) => Promise<void>;
  [key: string]: any;
}

const RoomMenu: React.FC<RoomMenuProps> = ({ active, joined, onRoomChange, ...rest }) => {
  const names = [...joined];
  const isActive = (name: string) => active === name;

  return (
    <Menu
      className="room-menu"
      size="large"
    >
      {names.map((name) => (
        <Menu.Item
          active={isActive(name)}
          className={`menu-item ${isActive(name) ? 'menu-active' : ''}`}
          key={name}
          name={name}
          onClick={() => onRoomChange(name)}
        >
          <Icon
            color="green"
            name="circle"
            size="tiny"
          />
          {name}
        </Menu.Item>
      ))}
      <Menu.Menu position="right">
        <RoomJoinModal
          centered
          size="small"
          trigger={
            <Button
              className="add-button"
              icon
            >
              <Icon name="plus" />
            </Button>
          }
          {...rest}
        />
      </Menu.Menu>
    </Menu>
  );
};

export default RoomMenu;
