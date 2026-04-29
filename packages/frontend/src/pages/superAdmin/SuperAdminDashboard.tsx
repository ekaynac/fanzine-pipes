import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Chip,
  LinearProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  People as PeopleIcon,
  Article as ArticleIcon,
  Description as SubmissionIcon,
  RateReview as ReviewIcon,
  TrendingUp as TrendingIcon,
  Business as BusinessIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { superAdminStatsApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate } from 'react-router-dom';

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  subtitle?: string;
}

function StatCard({ title, value, icon, color, subtitle }: StatCardProps) {
  return (
    <Card sx={{ height: '100%', bgcolor: `${color}.50` }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ color: `${color}.main`, display: 'flex', alignItems: 'center' }}>
            {icon}
          </Box>
          <Typography variant="h3" component="div" sx={{ fontWeight: 'bold', color: `${color}.main` }}>
            {value.toLocaleString()}
          </Typography>
        </Box>
        <Typography variant="h6" color="text.secondary" gutterBottom>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

export function SuperAdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: globalStats, isLoading: loadingGlobal, refetch: refetchGlobal } = useQuery({
    queryKey: ['superAdmin', 'globalStats'],
    queryFn: superAdminStatsApi.getGlobalStats,
    enabled: user?.role === 'SUPER_ADMIN',
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const { data: tenantStats, isLoading: loadingTenants, refetch: refetchTenants } = useQuery({
    queryKey: ['superAdmin', 'tenantStats'],
    queryFn: superAdminStatsApi.getTenantStats,
    enabled: user?.role === 'SUPER_ADMIN',
    refetchInterval: 30000,
  });

  const { data: recentActivity, isLoading: loadingActivity, refetch: refetchActivity } = useQuery({
    queryKey: ['superAdmin', 'recentActivity'],
    queryFn: superAdminStatsApi.getRecentActivity,
    enabled: user?.role === 'SUPER_ADMIN',
    refetchInterval: 15000, // Refetch every 15 seconds
  });

  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Access denied. This page is only accessible to Super Admins.
        </Alert>
      </Box>
    );
  }

  const handleRefreshAll = () => {
    refetchGlobal();
    refetchTenants();
    refetchActivity();
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'submission':
        return <SubmissionIcon fontSize="small" />;
      case 'issue':
        return <ArticleIcon fontSize="small" />;
      case 'review':
        return <ReviewIcon fontSize="small" />;
      case 'user':
        return <PeopleIcon fontSize="small" />;
      default:
        return null;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'submission':
        return 'primary';
      case 'issue':
        return 'success';
      case 'review':
        return 'warning';
      case 'user':
        return 'info';
      default:
        return 'default';
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Super Admin Dashboard</Typography>
        <Tooltip title="Refresh all data">
          <IconButton onClick={handleRefreshAll} color="primary">
            <RefreshIcon />
          </IconButton>
        </Tooltip>
      </Box>

      <Alert severity="info" sx={{ mb: 3 }}>
        Real-time overview of all tenants and system-wide statistics. Data auto-refreshes every 30 seconds.
      </Alert>

      {/* Global Statistics Cards */}
      {loadingGlobal ? (
        <LinearProgress sx={{ mb: 3 }} />
      ) : globalStats ? (
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Total Tenants"
              value={globalStats.totalTenants}
              icon={<BusinessIcon fontSize="large" />}
              color="primary"
              subtitle="Active organizations"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Total Users"
              value={globalStats.totalUsers}
              icon={<PeopleIcon fontSize="large" />}
              color="info"
              subtitle="Across all tenants"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Total Issues"
              value={globalStats.totalIssues}
              icon={<ArticleIcon fontSize="large" />}
              color="success"
              subtitle={`${globalStats.activeIssues} active`}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Total Submissions"
              value={globalStats.totalSubmissions}
              icon={<SubmissionIcon fontSize="large" />}
              color="warning"
              subtitle={`${globalStats.inReviewSubmissions} in review`}
            />
          </Grid>
        </Grid>
      ) : null}

      {/* Submission Statistics */}
      {globalStats && (
        <Card sx={{ mb: 4 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TrendingIcon /> Submission Breakdown
            </Typography>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="text.secondary">
                    {globalStats.draftSubmissions}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Draft
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="warning.main">
                    {globalStats.inReviewSubmissions}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    In Review
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="success.main">
                    {globalStats.acceptedSubmissions}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Accepted
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="primary.main">
                    {globalStats.totalReviews}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Total Reviews
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      <Grid container spacing={3}>
        {/* Tenant Statistics Table */}
        <Grid item xs={12} lg={7}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Tenant Statistics
              </Typography>
              {loadingTenants ? (
                <LinearProgress />
              ) : tenantStats && tenantStats.length > 0 ? (
                <TableContainer component={Paper} variant="outlined" sx={{ mt: 2 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell><strong>Tenant</strong></TableCell>
                        <TableCell align="center"><strong>Users</strong></TableCell>
                        <TableCell align="center"><strong>Issues</strong></TableCell>
                        <TableCell align="center"><strong>Submissions</strong></TableCell>
                        <TableCell align="center"><strong>Reviews</strong></TableCell>
                        <TableCell><strong>Active Issue</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tenantStats.map((tenant) => (
                        <TableRow
                          key={tenant.id}
                          hover
                          sx={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/tenants`)}
                        >
                          <TableCell>
                            <Box>
                              <Typography variant="body2" fontWeight="medium">
                                {tenant.name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {tenant.slug}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell align="center">
                            <Chip label={tenant.userCount} size="small" color="info" variant="outlined" />
                          </TableCell>
                          <TableCell align="center">
                            <Chip label={tenant.issueCount} size="small" color="success" variant="outlined" />
                          </TableCell>
                          <TableCell align="center">
                            <Chip label={tenant.submissionCount} size="small" color="warning" variant="outlined" />
                          </TableCell>
                          <TableCell align="center">
                            <Chip label={tenant.reviewCount} size="small" color="primary" variant="outlined" />
                          </TableCell>
                          <TableCell>
                            {tenant.activeIssueTitle ? (
                              <Chip label={tenant.activeIssueTitle} size="small" color="success" />
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                None
                              </Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                  No tenant data available.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Activity */}
        <Grid item xs={12} lg={5}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Recent Activity
              </Typography>
              {loadingActivity ? (
                <LinearProgress />
              ) : recentActivity && recentActivity.length > 0 ? (
                <Box sx={{ mt: 2, maxHeight: 500, overflow: 'auto' }}>
                  {recentActivity.map((activity, index) => (
                    <Box
                      key={`${activity.type}-${activity.id}-${index}`}
                      sx={{
                        p: 2,
                        mb: 1,
                        bgcolor: 'background.default',
                        borderRadius: 1,
                        borderLeft: 3,
                        borderColor: `${getActivityColor(activity.type)}.main`,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Chip
                          icon={getActivityIcon(activity.type) || undefined}
                          label={activity.type}
                          size="small"
                          color={getActivityColor(activity.type) as 'primary' | 'success' | 'warning' | 'info' | 'default'}
                          variant="outlined"
                        />
                        <Typography variant="caption" color="text.secondary">
                          {new Date(activity.createdAt).toLocaleString()}
                        </Typography>
                      </Box>
                      <Typography variant="body2" fontWeight="medium">
                        {activity.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {activity.tenantName}
                        {activity.metadata && (
                          <>
                            {' • '}
                            {activity.metadata.status || activity.metadata.role || activity.metadata.author}
                          </>
                        )}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                  No recent activity.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
