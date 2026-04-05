import './Search.css';
import { createSearchHubConnection } from '../../lib/hubFactory';
import * as library from '../../lib/searches';
import ErrorSegment from '../Shared/ErrorSegment';
import LoaderSegment from '../Shared/LoaderSegment';
import PlaceholderSegment from '../Shared/PlaceholderSegment';
import SearchDetail from './Detail/SearchDetail';
import SearchList from './List/SearchList';
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Button, Icon, Input, Segment } from 'semantic-ui-react';
import { v4 as uuidv4 } from 'uuid';

interface Server {
  isConnected: boolean;
  [key: string]: any;
}

interface Search {
  id: string;
  fileCount: number;
  isComplete: boolean;
  lockedFileCount: number;
  responseCount: number;
  searchText: string;
  startedAt: string;
  endedAt?: string;
  state: string;
  [key: string]: any;
}

interface SearchesProps {
  server?: Server;
}

const Searches: React.FC<SearchesProps> = ({ server } = {}) => {
  const [connecting, setConnecting] = useState(true);
  const [error, setError] = useState<string | undefined>(undefined);
  const [searches, setSearches] = useState<Record<string, Search>>({});

  const [removing, setRemoving] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [creating, setCreating] = useState(false);

  const inputRef = useRef<any>(null);

  const { id: searchId } = useParams();
  const navigateTo = useNavigate();
  const location = useLocation();

  const onConnecting = () => {
    setConnecting(true);
  };

  const onConnected = () => {
    setConnecting(false);
    setError(undefined);
  };

  const onConnectionError = (connectionError: string) => {
    setConnecting(false);
    setError(connectionError);
  };

  const onUpdate = (update: Record<string, Search> | ((old: Record<string, Search>) => Record<string, Search>)) => {
    setSearches(update);
    onConnected();
  };

  useEffect(() => {
    onConnecting();

    const searchHub = createSearchHubConnection();

    searchHub.on('list', (searchesEvent: Search[]) => {
      onUpdate(
        searchesEvent.reduce((accumulator: Record<string, Search>, search: Search) => {
          accumulator[search.id] = search;
          return accumulator;
        }, {}),
      );
      onConnected();
    });

    searchHub.on('update', (search: Search) => {
      onUpdate((old: Record<string, Search>) => ({ ...old, [search.id]: search }));
    });

    searchHub.on('delete', (search: Search) => {
      onUpdate((old: Record<string, Search>) => {
        delete old[search.id];
        return { ...old };
      });
    });

    searchHub.on('create', (search: Search) => {
      onUpdate((old: Record<string, Search>) => ({ ...old, [search.id]: search }));
    });

    searchHub.onreconnecting((connectionError?: Error) =>
      onConnectionError(connectionError?.message ?? 'Disconnected'),
    );
    searchHub.onreconnected(() => onConnected());
    searchHub.onclose((connectionError?: Error) =>
      onConnectionError(connectionError?.message ?? 'Disconnected'),
    );

    const connect = async () => {
      try {
        onConnecting();
        await searchHub.start();
      } catch (connectionError: any) {
        toast.error(connectionError?.message ?? 'Failed to connect');
        onConnectionError(connectionError?.message ?? 'Failed to connect');
      }
    };

    connect();

    return () => {
      searchHub.stop();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // create a new search, and optionally navigate to it to display the details
  // we do this if the user clicks the search icon, or repeats an existing search
  const create = async ({ navigate = false, search }: { navigate?: boolean; search?: string } = {}) => {
    const ref = inputRef?.current?.inputRef?.current;
    const searchText = search || ref.value;
    const id = uuidv4();

    try {
      setCreating(true);
      await library.create({ id, searchText });

      try {
        ref.value = '';
        ref.focus();
      } catch {
        // we are probably repeating an existing search; the input isn't mounted.  no-op.
      }

      setCreating(false);

      if (navigate) {
        navigateTo(`${location.pathname.replace(`/${searchId}`, '')}/${id}`);
      }
    } catch (createError: any) {
      console.error(createError);
      toast.error(
        createError?.response?.data ?? createError?.message ?? createError,
      );
      setCreating(false);
    }
  };

  // delete a search
  const remove = async (search: Search) => {
    try {
      setRemoving(true);

      await library.remove({ id: search.id });
      setSearches((old) => {
        delete old[search.id];
        return { ...old };
      });

      setRemoving(false);
    } catch (error_: any) {
      console.error(error_);
      toast.error(error_?.response?.data ?? error_?.message ?? error_);
      setRemoving(false);
    }
  };

  // stop an in-progress search
  const stop = async (search: Search) => {
    try {
      setStopping(true);
      await library.stop({ id: search.id });
      setStopping(false);
    } catch (stoppingError: any) {
      console.error(stoppingError);
      toast.error(
        stoppingError?.response?.data ??
          stoppingError?.message ??
          stoppingError,
      );
      setStopping(false);
    }
  };

  if (connecting) {
    return <LoaderSegment />;
  }

  if (error) {
    return <ErrorSegment caption={error} />;
  }

  // if searchId is not null, there's an id in the route.
  // display the details for the search, if there is one
  if (searchId) {
    if (searches[searchId]) {
      return (
        <SearchDetail
          creating={creating}
          disabled={!server?.isConnected}
          onCreate={create}
          onRemove={remove}
          onStop={stop}
          removing={removing}
          search={searches[searchId]}
          stopping={stopping}
        />
      );
    }

    // if the searchId doesn't match a search we know about, chop
    // the id off of the url and force navigation back to the list
    navigateTo(location.pathname.replace(`/${searchId}`, ''), {
      replace: true,
    });
  }

  inputRef?.current?.inputRef?.current.focus();

  return (
    <>
      <Segment
        className="search-segment"
        raised
      >
        <div className="search-segment-icon">
          <Icon
            name="search"
            size="big"
          />
        </div>
        <Input
          action={
            <>
              <Button
                disabled={creating || !server?.isConnected}
                icon="plus"
                onClick={() => create()}
              />
              <Button
                disabled={creating || !server?.isConnected}
                icon="search"
                onClick={() => create({ navigate: true })}
              />
            </>
          }
          className="search-input"
          disabled={creating || !server?.isConnected}
          input={
            <input
              data-lpignore="true"
              placeholder={
                server?.isConnected
                  ? 'Search phrase'
                  : 'Connect to server to perform a search'
              }
              type="search"
            />
          }
          loading={creating}
          onKeyUp={(keyUpEvent: React.KeyboardEvent) => (keyUpEvent.key === 'Enter' ? create() : '')}
          placeholder="Search phrase"
          ref={inputRef}
          size="big"
        />
      </Segment>
      {Object.keys(searches).length === 0 ? (
        <PlaceholderSegment
          caption="No searches to display"
          icon="search"
        />
      ) : (
        <SearchList
          connecting={connecting}
          error={error}
          onRemove={remove}
          onStop={stop}
          searches={searches}
        />
      )}
    </>
  );
};

export default Searches;
