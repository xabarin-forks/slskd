import './Rooms.css';
import * as rooms from '../../lib/rooms';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Dimmer,
  Header,
  Icon,
  Input,
  Loader,
  Modal,
  Table,
} from 'semantic-ui-react';

interface AvailableRoom {
  name: string;
  userCount: number;
  isPrivate?: boolean;
  isOwned?: boolean;
  isModerated?: boolean;
  [key: string]: any;
}

interface RoomJoinModalProps {
  joinRoom: (roomName: string) => Promise<void>;
  [key: string]: any;
}

const RoomJoinModal: React.FC<RoomJoinModalProps> = ({ joinRoom: parentJoinRoom, ...modalOptions }) => {
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState<AvailableRoom[]>([]);
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [sortBy, setSortBy] = useState<string>('name');
  const [sortOrder, setSortOrder] = useState<string>('desc');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getAvailableRooms = async () => {
      setLoading(true);
      const availableResult = await rooms.getAvailable();
      setAvailable(availableResult as AvailableRoom[]);
      setLoading(false);
    };

    if (open) getAvailableRooms();
  }, [open]);

  const sortedAvailable = useMemo(() => {
    const sorted = [...available].filter((room) =>
      room.name.toLowerCase().includes(filter.toLowerCase()),
    );

    sorted.sort((a, b) => {
      if (sortOrder === 'asc') {
        if (typeof (a as any)[sortBy] === 'string') {
          return (b as any)[sortBy].localeCompare((a as any)[sortBy]);
        }

        return (a as any)[sortBy] - (b as any)[sortBy];
      }

      if (typeof (a as any)[sortBy] === 'string') {
        return (a as any)[sortBy].localeCompare((b as any)[sortBy]);
      }

      return (b as any)[sortBy] - (a as any)[sortBy];
    });

    return sorted;
  }, [available, filter, sortBy, sortOrder]);

  const close = () => {
    setAvailable([]);
    setSelected(undefined);
    setSortBy('name');
    setSortOrder('desc');
    setFilter('');
    setOpen(false);
  };

  const joinRoom = async () => {
    await parentJoinRoom(selected!);
    close();
  };

  const isSelected = (room: AvailableRoom) => selected === room.name;

  return (
    <Modal
      className="join-room-modal"
      onClose={() => close()}
      onOpen={() => setOpen(true)}
      open={open}
      {...modalOptions}
    >
      <Header>
        <Icon name="comments" />
        <Modal.Content>Join Room</Modal.Content>
      </Header>
      <Modal.Content scrolling>
        {loading ? (
          <Dimmer
            active
            inverted
          >
            <Loader
              content="Loading Room List"
              inverted
            />
          </Dimmer>
        ) : (
          <>
            <Input
              fluid
              icon="filter"
              onChange={(_: any, event: { value: string }) => setFilter(event.value)}
              placeholder="Room Filter"
            />
            <Table
              celled
              selectable
            >
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell onClick={() => setSortBy('name')}>
                    Name
                    <Icon
                      link={sortBy === 'name'}
                      name={
                        sortBy === 'name'
                          ? (sortOrder === 'asc' ? 'chevron up' : 'chevron down')
                          : undefined as any
                      }
                      onClick={() =>
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
                      }
                    />
                  </Table.HeaderCell>
                  <Table.HeaderCell onClick={() => setSortBy('userCount')}>
                    Users
                    <Icon
                      link={sortBy === 'userCount'}
                      name={
                        sortBy === 'userCount'
                          ? (sortOrder === 'asc' ? 'chevron up' : 'chevron down')
                          : undefined as any
                      }
                      onClick={() =>
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
                      }
                    />
                  </Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {sortedAvailable.map((room) => (
                  <Table.Row
                    key={room.name}
                    onClick={() => setSelected(room.name)}
                    style={isSelected(room) ? { fontWeight: 'bold' } : {}}
                  >
                    <Table.Cell>
                      {isSelected(room) && (
                        <Icon
                          color="green"
                          name="check"
                        />
                      )}
                      {room.isPrivate && <Icon name="lock" />}
                      {room.isOwned && <Icon name="chess queen" />}
                      {room.isModerated && <Icon name="gavel" />}
                      {room.name}
                    </Table.Cell>
                    <Table.Cell>{room.userCount}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </>
        )}
      </Modal.Content>
      <Modal.Actions>
        <Button onClick={() => setOpen(false)}>Cancel</Button>
        <Button
          disabled={!selected}
          onClick={() => joinRoom()}
          positive
        >
          Join
        </Button>
      </Modal.Actions>
    </Modal>
  );
};

export default RoomJoinModal;
