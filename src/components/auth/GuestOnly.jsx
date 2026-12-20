import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { safeNext } from '../../utils/returnTo';
import { CircularProgress, Box, Alert } from '@mui/material';

/** Sign-in page: someone who is already signed in goes to the app instead of seeing the form again. */
const GuestOnly = ({ children }) => {
  const { isAuthenticated, loading, serverError } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  // Not signed out: the server just cannot answer, so say that instead of showing the sign-in form.
  if (!isAuthenticated && serverError && localStorage.getItem('accessToken')) {
    return <Box p={3}><Alert severity="error">{serverError}</Alert></Box>;
  }

  return isAuthenticated ? <Navigate to={safeNext(location.search) || '/erp/dashboard'} replace /> : children;
};

export default GuestOnly;
