import React from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

/**
 * Compatibility shim for class components that need router props.
 * Provides location, navigate (as history.push/replace), and params.
 * Remove this when class components are converted to functional.
 */
const withRouter = (Component) => {
  const Wrapper = (props) => {
    const location = useLocation();
    const navigate = useNavigate();
    const parameters = useParams();

    const history = {
      push: (path, state) => navigate(path, { state }),
      replace: (path, state) => navigate(path, { replace: true, state }),
    };

    return (
      <Component
        {...props}
        history={history}
        location={location}
        params={parameters}
      />
    );
  };

  Wrapper.displayName = `withRouter(${Component.displayName || Component.name || 'Component'})`;
  return Wrapper;
};

export default withRouter;
