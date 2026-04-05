import { browse } from '../../../lib/shares';
import { CodeEditor, LoaderSegment, Switch } from '../../Shared';
import React, { useEffect, useState } from 'react';
import { Button, Icon, Modal } from 'semantic-ui-react';

interface ShareInfo {
  id: string;
  localPath: string;
  remotePath: string;
  [key: string]: any;
}

interface ContentsModalProps {
  onClose: () => void;
  share: ShareInfo | false;
  theme?: string;
}

const ContentsModal: React.FC<ContentsModalProps> = ({ onClose, share, theme }) => {
  const [loading, setLoading] = useState(true);
  const [contents, setContents] = useState<string | undefined>();

  const { id, localPath, remotePath } = (share as ShareInfo) || {};

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);

      const result = await browse({ id });

      const directories = result.map((directory: any) => {
        const lines = [directory.name.replace(remotePath, localPath)];
        const directoryFilesOrderedByFilename = directory.files.sort(
          (file1: any, file2: any) => file1.filename.localeCompare(file2.filename),
        );

        for (const file of directoryFilesOrderedByFilename) {
          lines.push('\t' + file.filename.replace(remotePath, ''));
        }

        lines.push('');

        return lines.join('\n');
      });

      setContents(directories.join('\n'));
      setLoading(false);
    };

    if (id) {
      fetch();
    } else {
      setLoading(true);
      setContents(undefined);
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal
      onClose={onClose}
      open={!!share}
      size="large"
    >
      <Modal.Header>
        <Icon name="folder" />
        {localPath}
      </Modal.Header>
      <Modal.Content
        className="share-ls-content"
        scrolling
      >
        <Switch loading={loading && <LoaderSegment className="modal-loader" />}>
          <CodeEditor
            basicSetup={false}
            editable={false}
            style={{ minHeight: 500 }}
            theme={theme}
            value={contents || ''}
          />
        </Switch>
      </Modal.Content>
      <Modal.Actions>
        <Button onClick={onClose}>Close</Button>
      </Modal.Actions>
    </Modal>
  );
};

export default ContentsModal;
