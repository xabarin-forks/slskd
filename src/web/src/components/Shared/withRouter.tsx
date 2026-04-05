import React from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

interface RouterProps {
  history: {
    push: (path: string, state?: any) => void;
    replace: (path: string, state?: any) => void;
  };
  location: ReturnType<typeof useLocation>;
  params: Record<string, string | undefined>;
}

/**
 * Compatibility shim for class components that need router props.
 * Provides location, navigate (as history.push/replace), and params.
 * Remove this when class components are converted to functional.
 */
const withRouter = <P extends RouterProps>(Component: React.ComponentType<P>) => {
  const Wrapper: React.FC<Omit<P, keyof RouterProps>> = (props) => {
    const location = useLocation();
    const navigate = useNavigate();
    const parameters = useParams();

    const history = {
      push: (path: string, state?: any) => navigate(path, { state }),
      replace: (path: string, state?: any) => navigate(path, { replace: true, state }),
    };

    return (
      <Component
        {...(props as any)}
        history={history}
        location={location}
        params={parameters}
      />
    );
  };

  Wrapper.displayName = `withRouter(${(Component as any).displayName || Component.name || 'Component'})`;
  return Wrapper;
};

export default withRouter;
