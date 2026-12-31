import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, sessionMessage } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname,
          notice: sessionMessage
            ? null
            : {
                type: 'warning',
                text: 'Silakan login terlebih dahulu untuk mengakses halaman ini.',
              },
        }}
      />
    );
  }

  return children;
}
