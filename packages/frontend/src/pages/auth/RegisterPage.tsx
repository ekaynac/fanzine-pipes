import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Alert,
  CircularProgress,
  Chip,
  Container,
} from '@mui/material';
import { useAuth } from '../../hooks/useAuth';
import { authApi, type InvitationInfo } from '../../services/api';

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { acceptInvitation, isAuthenticated } = useAuth();

  const token = searchParams.get('token');

  const [invitationInfo, setInvitationInfo] = useState<InvitationInfo | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Validate the invitation token on mount
  useEffect(() => {
    const validateToken = async () => {
      if (!token) {
        setError('Invalid invitation link. Please check your email for the correct link.');
        setValidating(false);
        return;
      }

      try {
        const info = await authApi.validateInvitation(token);
        setInvitationInfo(info);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invalid or expired invitation token');
      } finally {
        setValidating(false);
      }
    };

    validateToken();
  }, [token]);

  const validatePassword = () => {
    if (password.length < 8) {
      setValidationError('Password must be at least 8 characters long');
      return false;
    }
    if (password !== confirmPassword) {
      setValidationError('Passwords do not match');
      return false;
    }
    setValidationError(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) return;
    if (!validatePassword()) return;

    setLoading(true);
    setError(null);

    try {
      await acceptInvitation(token, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete registration');
    } finally {
      setLoading(false);
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'FANZINE_ADMIN':
        return 'Admin';
      case 'EDITOR':
        return 'Editor';
      default:
        return role;
    }
  };

  const getRoleColor = (role: string): 'primary' | 'secondary' => {
    return role === 'FANZINE_ADMIN' ? 'primary' : 'secondary';
  };

  if (validating) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        py: 4,
      }}
    >
      <Container maxWidth="sm">
        <Card>
          <CardContent sx={{ p: 4 }}>
            {error && !invitationInfo ? (
              <>
                <Typography variant="h4" component="h1" gutterBottom align="center">
                  Invalid Invitation
                </Typography>
                <Alert severity="error" sx={{ mb: 3 }}>
                  {error}
                </Alert>
                <Box sx={{ textAlign: 'center' }}>
                  <Button component={RouterLink} to="/login" variant="contained">
                    Go to Login
                  </Button>
                </Box>
              </>
            ) : invitationInfo ? (
              <>
                <Box sx={{ textAlign: 'center', mb: 4 }}>
                  <Typography variant="h4" component="h1" gutterBottom>
                    Join {invitationInfo.tenantName}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    You've been invited to join as{' '}
                    <Chip
                      label={getRoleLabel(invitationInfo.role)}
                      color={getRoleColor(invitationInfo.role)}
                      size="small"
                      sx={{ ml: 0.5 }}
                    />
                  </Typography>
                </Box>

                {error && (
                  <Alert severity="error" sx={{ mb: 3 }}>
                    {error}
                  </Alert>
                )}

                {validationError && (
                  <Alert severity="warning" sx={{ mb: 3 }}>
                    {validationError}
                  </Alert>
                )}

                <form onSubmit={handleSubmit}>
                  <TextField
                    fullWidth
                    label="Email"
                    type="email"
                    value={invitationInfo.email}
                    margin="normal"
                    disabled
                    InputProps={{
                      readOnly: true,
                    }}
                  />
                  <TextField
                    fullWidth
                    label="Password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    margin="normal"
                    required
                    disabled={loading}
                    helperText="Minimum 8 characters"
                    autoFocus
                  />
                  <TextField
                    fullWidth
                    label="Confirm Password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    margin="normal"
                    required
                    disabled={loading}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    fullWidth
                    size="large"
                    disabled={loading || !password || !confirmPassword}
                    sx={{ mt: 3, py: 1.5 }}
                  >
                    {loading ? <CircularProgress size={24} /> : 'Complete Registration'}
                  </Button>
                </form>
              </>
            ) : null}

            <Box sx={{ mt: 3, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Already have an account?{' '}
                <RouterLink to="/login" style={{ color: 'inherit' }}>
                  Sign in
                </RouterLink>
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
