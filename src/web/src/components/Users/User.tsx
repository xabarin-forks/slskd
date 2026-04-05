import React from 'react';
import { Icon, Item } from 'semantic-ui-react';

interface ImagePlaceholderProps {}

const ImagePlaceholder: React.FC<ImagePlaceholderProps> = () => (
  <div className="users-picture-placeholder ui small image">
    <Icon
      name="camera"
      size="big"
    />
  </div>
);

interface PresenceProps {
  presence: string;
}

const Presence: React.FC<PresenceProps> = ({ presence }) => {
  const colors: Record<string, 'yellow' | 'green'> = {
    Away: 'yellow',
    Online: 'green',
  };

  return (
    <Icon
      color={colors[presence] || 'grey'}
      name="circle"
    />
  );
};

interface FreeUploadSlotProps {
  hasFreeUploadSlot: boolean;
}

const FreeUploadSlot: React.FC<FreeUploadSlotProps> = ({ hasFreeUploadSlot }) => (
  <Icon
    color={hasFreeUploadSlot ? 'green' : 'red'}
    name={hasFreeUploadSlot ? 'check' : 'close'}
  />
);

interface UserProps {
  address?: string;
  description?: string;
  hasPicture?: boolean;
  picture?: string;
  port?: number;
  presence?: string;
  queueLength?: number;
  uploadSlots?: number;
  username?: string;
}

const User: React.FC<UserProps> = ({
  address,
  description,
  hasPicture,
  picture,
  port,
  presence,
  queueLength,
  uploadSlots,
  username,
}) => (
  <Item>
    {hasPicture ? (
      <Item.Image
        size="small"
        src={`data:image;base64,${picture}`}
      />
    ) : (
      <ImagePlaceholder />
    )}

    <Item.Content>
      <Item.Header as="a">
        <Presence presence={presence || ''} />
        {username}
      </Item.Header>
      <Item.Meta>
        Free Upload Slot: <FreeUploadSlot hasFreeUploadSlot />, Total Upload
        Slots: {uploadSlots}, Queue Length: {queueLength}, IP Address: {address}
        , Port: {port}
      </Item.Meta>
      <Item.Description>{description || 'No user info.'}</Item.Description>
    </Item.Content>
  </Item>
);

export default User;
