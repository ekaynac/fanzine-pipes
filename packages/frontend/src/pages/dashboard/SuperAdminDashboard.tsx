import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Typography,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Chip,
  Button,
  Skeleton,
  Divider,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  Tooltip,
} from '@mui/material';
import {
  Business as BusinessIcon,
  People as PeopleIcon,
  Article as ArticleIcon,
  Description as DescriptionIcon,
  RateReview as RateReviewIcon,
  Storage as StorageIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  AccessTime as AccessTimeIcon,
  Add as AddIcon,
  ArrowForward as ArrowForwardIcon,
} from '@mui/icons-material';
import { statsApi } from '../../services/api';

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  loading?: boolean;
  subtitle?: string;
}

function StatCard({ title, value, icon, color, loading, subtitle }: StatCardProps) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {title}
            </Typography>
            {loading ? (
              <Skeleton width={80} height={40} />
            ) : (
              <Typography variant="h4" component="div" fontWeight={700}>
                {value}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="caption" color="text.secondary">
                {subtitle}
              </Typography>
            )}
          </Box>
          <Box
            sx={{
              bgcolor: color,
              borderRadius: 2,
              p: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

const statusColors: Record<string, 'default' | 'info' | 'success' | 'error' | 'warning'> = {
  DRAFT: 'default',
  ACTIVE: 'success',
  CLOSED: 'error',
  IN_REVIEW: 'info',
  ACCEPTED: 'success',
  REJECTED: 'error',
};

export function SuperAdminDashboard() {
  const navigate = useNavigate();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['system-stats'],
    queryFn: statsApi.getSystemStats,
    refetchInterval: 60000, // Refresh every minute
  });

  const { data: health, isLoading: healthLoading } = useQuery({
    queryKey: ['system-health'],
    queryFn: statsApi.getSystemHealth,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" gutterBottom>
            System Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Overview of all tenants and system health
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/tenants')}
        >
          Manage Tenants
        </Button>
      </Box>

      {/* System Health Alert */}
      {health && health.warnings.staleSubmissions > 0 && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          <strong>{health.warnings.staleSubmissions}</strong> submissions have been in review for more than 7 days without reviews.
        </Alert>
      )}

      {/* Main Stats Grid */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard
            title="Total Tenants"
            value={stats?.totals.tenants ?? 0}
            icon={<BusinessIcon sx={{ color: 'white' }} />}
            color="primary.main"
            loading={statsLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard
            title="Total Users"
            value={stats?.totals.users ?? 0}
            icon={<PeopleIcon sx={{ color: 'white' }} />}
            color="info.main"
            loading={statsLoading}
            subtitle={stats ? `${stats.usersByRole.pendingInvitations} pending` : undefined}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard
            title="Total Issues"
            value={stats?.totals.issues ?? 0}
            icon={<ArticleIcon sx={{ color: 'white' }} />}
            color="secondary.main"
            loading={statsLoading}
            subtitle={stats ? `${stats.totals.activeIssues} active` : undefined}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard
            title="Submissions"
            value={stats?.totals.submissions ?? 0}
            icon={<DescriptionIcon sx={{ color: 'white' }} />}
            color="warning.main"
            loading={statsLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard
            title="Total Reviews"
            value={stats?.totals.reviews ?? 0}
            icon={<RateReviewIcon sx={{ color: 'white' }} />}
            color="success.main"
            loading={statsLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <StatCard
            title="DB Latency"
            value={health ? `${health.database.latencyMs}ms` : '-'}
            icon={<StorageIcon sx={{ color: 'white' }} />}
            color={health && health.database.latencyMs < 100 ? 'success.main' : 'warning.main'}
            loading={healthLoading}
            subtitle={health ? `${health.database.sizeMb} MB` : undefined}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Submissions by Status */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Submissions by Status
            </Typography>
            {statsLoading ? (
              <Box>
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} height={40} sx={{ mb: 1 }} />
                ))}
              </Box>
            ) : stats ? (
              <Box>
                <Box sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="body2">Draft</Typography>
                    <Typography variant="body2" fontWeight={600}>{stats.submissionsByStatus.draft}</Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={(stats.submissionsByStatus.draft / Math.max(stats.totals.submissions, 1)) * 100}
                    sx={{ height: 8, borderRadius: 1 }}
                    color="inherit"
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="body2">In Review</Typography>
                    <Typography variant="body2" fontWeight={600}>{stats.submissionsByStatus.inReview}</Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={(stats.submissionsByStatus.inReview / Math.max(stats.totals.submissions, 1)) * 100}
                    sx={{ height: 8, borderRadius: 1 }}
                    color="info"
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="body2">Accepted</Typography>
                    <Typography variant="body2" fontWeight={600}>{stats.submissionsByStatus.accepted}</Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={(stats.submissionsByStatus.accepted / Math.max(stats.totals.submissions, 1)) * 100}
                    sx={{ height: 8, borderRadius: 1 }}
                    color="success"
                  />
                </Box>
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="body2">Rejected</Typography>
                    <Typography variant="body2" fontWeight={600}>{stats.submissionsByStatus.rejected}</Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={(stats.submissionsByStatus.rejected / Math.max(stats.totals.submissions, 1)) * 100}
                    sx={{ height: 8, borderRadius: 1 }}
                    color="error"
                  />
                </Box>
              </Box>
            ) : null}
          </Paper>
        </Grid>

        {/* Users by Role */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Users by Role
            </Typography>
            {statsLoading ? (
              <Box>
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} height={40} sx={{ mb: 1 }} />
                ))}
              </Box>
            ) : stats ? (
              <List disablePadding>
                <ListItem sx={{ px: 0 }}>
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: 'error.main' }}>
                      <PeopleIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText primary="Super Admins" secondary="System administrators" />
                  <Typography variant="h6">{stats.usersByRole.superAdmins}</Typography>
                </ListItem>
                <Divider />
                <ListItem sx={{ px: 0 }}>
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: 'primary.main' }}>
                      <PeopleIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText primary="Fanzine Admins" secondary="Tenant administrators" />
                  <Typography variant="h6">{stats.usersByRole.fanzineAdmins}</Typography>
                </ListItem>
                <Divider />
                <ListItem sx={{ px: 0 }}>
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: 'info.main' }}>
                      <PeopleIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText primary="Editors" secondary="Content reviewers" />
                  <Typography variant="h6">{stats.usersByRole.editors}</Typography>
                </ListItem>
                <Divider />
                <ListItem sx={{ px: 0 }}>
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: 'warning.main' }}>
                      <AccessTimeIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText primary="Pending Invitations" secondary="Awaiting acceptance" />
                  <Typography variant="h6">{stats.usersByRole.pendingInvitations}</Typography>
                </ListItem>
              </List>
            ) : null}
          </Paper>
        </Grid>

        {/* System Health */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">System Health</Typography>
              <Chip
                icon={health?.database.status === 'healthy' ? <CheckCircleIcon /> : <WarningIcon />}
                label={health?.database.status || 'Unknown'}
                color={health?.database.status === 'healthy' ? 'success' : 'warning'}
                size="small"
              />
            </Box>
            {healthLoading ? (
              <Box>
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} height={40} sx={{ mb: 1 }} />
                ))}
              </Box>
            ) : health ? (
              <Box>
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" color="text.secondary">Server Uptime</Typography>
                  <Typography variant="h6">{formatUptime(health.uptime)}</Typography>
                </Box>
                <Divider sx={{ my: 2 }} />
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" color="text.secondary">Database Size</Typography>
                  <Typography variant="h6">{health.database.sizeMb} MB</Typography>
                </Box>
                <Divider sx={{ my: 2 }} />
                <Box>
                  <Typography variant="body2" color="text.secondary">Warnings</Typography>
                  <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap' }}>
                    <Tooltip title="Submissions in review for >7 days without reviews">
                      <Chip
                        size="small"
                        label={`${health.warnings.staleSubmissions} stale submissions`}
                        color={health.warnings.staleSubmissions > 0 ? 'warning' : 'success'}
                      />
                    </Tooltip>
                    <Tooltip title="Tenants without any active issues">
                      <Chip
                        size="small"
                        label={`${health.warnings.tenantsWithoutActiveIssues} inactive tenants`}
                        color={health.warnings.tenantsWithoutActiveIssues > 0 ? 'warning' : 'success'}
                      />
                    </Tooltip>
                  </Box>
                </Box>
              </Box>
            ) : null}
          </Paper>
        </Grid>

        {/* Tenant Breakdown Table */}
        <Grid item xs={12} lg={8}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">Tenant Overview</Typography>
              <Button
                size="small"
                endIcon={<ArrowForwardIcon />}
                onClick={() => navigate('/tenants')}
              >
                Manage Tenants
              </Button>
            </Box>
            {statsLoading ? (
              <Box>
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} height={60} sx={{ mb: 1 }} />
                ))}
              </Box>
            ) : stats && stats.tenantBreakdown.length > 0 ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Tenant</TableCell>
                      <TableCell align="center">Users</TableCell>
                      <TableCell align="center">Issues</TableCell>
                      <TableCell align="center">Active</TableCell>
                      <TableCell align="center">Submissions</TableCell>
                      <TableCell align="center">Reviews</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {stats.tenantBreakdown.map((tenant) => (
                      <TableRow key={tenant.id} hover>
                        <TableCell>
                          <Box>
                            <Typography variant="body2" fontWeight={600}>{tenant.name}</Typography>
                            <Typography variant="caption" color="text.secondary">{tenant.slug}</Typography>
                          </Box>
                        </TableCell>
                        <TableCell align="center">
                          <Chip size="small" label={tenant.userCount} />
                        </TableCell>
                        <TableCell align="center">
                          <Chip size="small" label={tenant.issueCount} />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            size="small"
                            label={tenant.activeIssues}
                            color={tenant.activeIssues > 0 ? 'success' : 'default'}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip size="small" label={tenant.submissionCount} />
                        </TableCell>
                        <TableCell align="center">
                          <Chip size="small" label={tenant.reviewCount} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No tenants found. Create your first tenant to get started.
              </Typography>
            )}
          </Paper>
        </Grid>

        {/* Recent Activity */}
        <Grid item xs={12} lg={4}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Recent Activity
            </Typography>
            {statsLoading ? (
              <Box>
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} height={60} sx={{ mb: 1 }} />
                ))}
              </Box>
            ) : stats && stats.recentActivity.length > 0 ? (
              <List disablePadding>
                {stats.recentActivity.map((activity, index) => (
                  <Box key={`${activity.type}-${activity.id}`}>
                    {index > 0 && <Divider />}
                    <ListItem sx={{ px: 0 }}>
                      <ListItemAvatar>
                        <Avatar sx={{ bgcolor: activity.type === 'submission' ? 'info.main' : 'secondary.main' }}>
                          {activity.type === 'submission' ? <DescriptionIcon /> : <ArticleIcon />}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>
                              {activity.title}
                            </Typography>
                            <Chip
                              label={activity.status}
                              size="small"
                              color={statusColors[activity.status] || 'default'}
                              sx={{ height: 20, fontSize: '0.7rem' }}
                            />
                          </Box>
                        }
                        secondary={
                          <Typography variant="caption" color="text.secondary">
                            {activity.tenantName} - {new Date(activity.createdAt).toLocaleDateString()}
                          </Typography>
                        }
                      />
                    </ListItem>
                  </Box>
                ))}
              </List>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No recent activity.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
