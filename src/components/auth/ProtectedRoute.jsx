import { Navigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { CircularProgress, Box, Alert } from '@mui/material';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading, serverError } = useAuth();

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

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace />;
  }

  return children;
};

export default ProtectedRoute;
