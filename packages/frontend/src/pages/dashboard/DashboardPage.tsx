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
  ListItemSecondaryAction,
  Chip,
  Button,
  Skeleton,
  Divider,
} from '@mui/material';
import {
  Article as ArticleIcon,
  Description as DescriptionIcon,
  RateReview as RateReviewIcon,
  CheckCircle as CheckCircleIcon,
  Add as AddIcon,
  ArrowForward as ArrowForwardIcon,
} from '@mui/icons-material';
import { useAuth } from '../../hooks/useAuth';
import { statsApi } from '../../services/api';
import { SuperAdminDashboard } from './SuperAdminDashboard';

const statusColors: Record<string, 'default' | 'info' | 'success' | 'error'> = {
  DRAFT: 'default',
  IN_REVIEW: 'info',
  ACCEPTED: 'success',
  REJECTED: 'error',
};

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  loading?: boolean;
}

function StatCard({ title, value, icon, color, loading }: StatCardProps) {
  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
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
          <Box>
            <Typography variant="body2" color="text.secondary">
              {title}
            </Typography>
            {loading ? (
              <Skeleton width={60} height={32} />
            ) : (
              <Typography variant="h5" component="div" fontWeight={600}>
                {value}
              </Typography>
            )}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isAdmin = isSuperAdmin || user?.role === 'FANZINE_ADMIN';

  // Super Admin gets a special dashboard
  if (isSuperAdmin) {
    return <SuperAdminDashboard />;
  }

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: statsApi.getDashboard,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Dashboard
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Welcome back, {user?.email}
      </Typography>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Active Issues"
            value={stats?.activeIssues ?? 0}
            icon={<ArticleIcon sx={{ color: 'white' }} />}
            color="primary.main"
            loading={isLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Submissions"
            value={stats?.totalSubmissions ?? 0}
            icon={<DescriptionIcon sx={{ color: 'white' }} />}
            color="info.main"
            loading={isLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Pending Reviews"
            value={stats?.pendingReviews ?? 0}
            icon={<RateReviewIcon sx={{ color: 'white' }} />}
            color="warning.main"
            loading={isLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Accepted"
            value={stats?.acceptedSubmissions ?? 0}
            icon={<CheckCircleIcon sx={{ color: 'white' }} />}
            color="success.main"
            loading={isLoading}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">Recent Submissions</Typography>
              <Button
                size="small"
                endIcon={<ArrowForwardIcon />}
                onClick={() => navigate('/submissions')}
              >
                View All
              </Button>
            </Box>
            {isLoading ? (
              <Box>
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} height={60} sx={{ mb: 1 }} />
                ))}
              </Box>
            ) : stats?.recentSubmissions && stats.recentSubmissions.length > 0 ? (
              <List disablePadding>
                {stats.recentSubmissions.map((submission, index) => (
                  <Box key={submission.id}>
                    {index > 0 && <Divider />}
                    <ListItem
                      sx={{ px: 0, cursor: 'pointer' }}
                      onClick={() => navigate(`/workbench/${submission.id}`)}
                    >
                      <ListItemText
                        primary={submission.title}
                        secondary={
                          <Box component="span">
                            by {submission.authorName} • {submission.issueTitle}
                          </Box>
                        }
                      />
                      <ListItemSecondaryAction>
                        <Chip
                          label={submission.status}
                          color={statusColors[submission.status] || 'default'}
                          size="small"
                        />
                      </ListItemSecondaryAction>
                    </ListItem>
                  </Box>
                ))}
              </List>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No submissions yet. Create your first submission to get started.
              </Typography>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Quick Actions
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {isAdmin && (
                <>
                  <Button
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={() => navigate('/issues')}
                    fullWidth
                  >
                    Create Issue
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={() => navigate('/submissions')}
                    fullWidth
                  >
                    Add Submission
                  </Button>
                </>
              )}
              <Button
                variant="contained"
                startIcon={<RateReviewIcon />}
                onClick={() => navigate('/reviews')}
                fullWidth
              >
                Review Submissions
              </Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
