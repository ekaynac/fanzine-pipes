import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';

import { useAuth } from './hooks/useAuth';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { AcceptInvitationPage } from './pages/auth/AcceptInvitationPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { IssuesPage } from './pages/issues/IssuesPage';
import { SubmissionsPage } from './pages/submissions/SubmissionsPage';
import { VerificationWorkbench } from './pages/workbench/VerificationWorkbench';
import { ReviewsPage } from './pages/reviews/ReviewsPage';
import { ReviewSwipePage } from './pages/reviews/ReviewSwipePage';
import { UsersPage } from './pages/users/UsersPage';
import { TenantsPage } from './pages/tenants/TenantsPage';
import { SuperAdminDashboard } from './pages/superAdmin/SuperAdminDashboard';

function App() {
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="super-admin" element={<SuperAdminDashboard />} />
          <Route path="issues" element={<IssuesPage />} />
          <Route path="submissions" element={<SubmissionsPage />} />
          <Route path="workbench/:id" element={<VerificationWorkbench />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="reviews/swipe" element={<ReviewSwipePage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="tenants" element={<TenantsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
