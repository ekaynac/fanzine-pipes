import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardActions,
  Button,
  Grid,
  Chip,
  Rating,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Skeleton,
  Alert,
} from '@mui/material';
import {
  RateReview as ReviewIcon,
  Visibility as ViewIcon,
  VisibilityOff as BlindIcon,
  SwipeRight as SwipeIcon,
} from '@mui/icons-material';
import toast from 'react-hot-toast';
import { submissionApi, reviewApi, issueApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import type { Submission, Issue } from '@mevzular/shared';

type SubmissionWithStats = Submission & { reviewCount?: number; averageRating?: number | null };

export function ReviewsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [filterIssueId, setFilterIssueId] = useState<number | ''>('');
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState<SubmissionWithStats | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [existingReviewId, setExistingReviewId] = useState<number | null>(null);

  const { data: issuesData } = useQuery({
    queryKey: ['issues-for-select'],
    queryFn: () => issueApi.list(1, 100),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['submissions-for-review', filterIssueId],
    queryFn: () =>
      submissionApi.list(1, 100, filterIssueId || undefined, 'IN_REVIEW'),
  });

  const createReviewMutation = useMutation({
    mutationFn: (data: { submissionId: number; rating: number; comment?: string }) =>
      reviewApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions-for-review'] });
      queryClient.invalidateQueries({ queryKey: ['my-review'] });
      closeReviewDialog();
      toast.success('Review submitted successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const updateReviewMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { rating?: number; comment?: string } }) =>
      reviewApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions-for-review'] });
      queryClient.invalidateQueries({ queryKey: ['my-review'] });
      closeReviewDialog();
      toast.success('Review updated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const openReviewDialog = async (submission: SubmissionWithStats) => {
    setSelectedSubmission(submission);
    setRating(null);
    setComment('');
    setExistingReviewId(null);

    // Check if user already has a review
    try {
      const myReview = await reviewApi.getMy(submission.id);
      if (myReview) {
        setRating(myReview.rating);
        setComment(myReview.comment || '');
        setExistingReviewId(myReview.id);
      }
    } catch {
      // No existing review
    }

    setReviewDialogOpen(true);
  };

  const closeReviewDialog = () => {
    setReviewDialogOpen(false);
    setSelectedSubmission(null);
    setRating(null);
    setComment('');
    setExistingReviewId(null);
  };

  const handleSubmitReview = () => {
    if (!selectedSubmission || !rating) return;

    if (existingReviewId) {
      updateReviewMutation.mutate({
        id: existingReviewId,
        data: { rating, comment: comment || undefined },
      });
    } else {
      createReviewMutation.mutate({
        submissionId: selectedSubmission.id,
        rating,
        comment: comment || undefined,
      });
    }
  };

  const issues = issuesData?.items || [];
  const submissions = data?.items || [];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Reviews</Typography>
        <Button
          variant="contained"
          startIcon={<SwipeIcon />}
          onClick={() => navigate('/reviews/swipe')}
          disabled={!data?.items?.length}
        >
          Start Review Mode
        </Button>
      </Box>

      {user?.role === 'EDITOR' && (
        <Alert severity="info" icon={<BlindIcon />} sx={{ mb: 3 }}>
          <strong>Blind Review Mode:</strong> Author names are hidden to ensure unbiased review.
        </Alert>
      )}

      <Box sx={{ mb: 3 }}>
        <FormControl size="small" sx={{ minWidth: 250 }}>
          <InputLabel>Filter by Issue</InputLabel>
          <Select
            value={filterIssueId}
            label="Filter by Issue"
            onChange={(e) => setFilterIssueId(e.target.value as number | '')}
          >
            <MenuItem value="">All Issues</MenuItem>
            {issues.map((issue: Issue) => (
              <MenuItem key={issue.id} value={issue.id}>
                {issue.title}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {isLoading ? (
        <Grid container spacing={3}>
          {[1, 2, 3].map((i) => (
            <Grid item xs={12} sm={6} md={4} key={i}>
              <Skeleton variant="rectangular" height={200} sx={{ borderRadius: 2 }} />
            </Grid>
          ))}
        </Grid>
      ) : submissions.length === 0 ? (
        <Alert severity="info">
          No submissions pending review. Check back later or select a different issue.
        </Alert>
      ) : (
        <Grid container spacing={3}>
          {submissions.map((submission) => (
            <Grid item xs={12} sm={6} md={4} key={submission.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flex: 1 }}>
                  <Typography variant="h6" gutterBottom noWrap>
                    {submission.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    by {submission.authorName}
                  </Typography>
                  <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    {submission.averageRating ? (
                      <>
                        <Rating value={submission.averageRating} precision={0.5} size="small" readOnly />
                        <Typography variant="caption" color="text.secondary">
                          ({submission.reviewCount} reviews)
                        </Typography>
                      </>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        No reviews yet
                      </Typography>
                    )}
                  </Box>
                  <Box sx={{ mt: 1 }}>
                    <Chip
                      label={submission.originalFileKey ? 'From File' : 'Manual Entry'}
                      size="small"
                      variant="outlined"
                    />
                  </Box>
                </CardContent>
                <CardActions sx={{ justifyContent: 'flex-end', p: 2, pt: 0 }}>
                  <Button
                    size="small"
                    startIcon={<ViewIcon />}
                    onClick={() => navigate(`/workbench/${submission.id}`)}
                  >
                    View
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<ReviewIcon />}
                    onClick={() => openReviewDialog(submission)}
                  >
                    Review
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onClose={closeReviewDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {existingReviewId ? 'Update Review' : 'Submit Review'}
        </DialogTitle>
        <DialogContent>
          {selectedSubmission && (
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle1" fontWeight={500}>
                {selectedSubmission.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                by {selectedSubmission.authorName}
              </Typography>
            </Box>
          )}

          <Box sx={{ mb: 3 }}>
            <Typography component="legend" gutterBottom>
              Rating *
            </Typography>
            <Rating
              value={rating}
              onChange={(_, value) => setRating(value)}
              size="large"
            />
          </Box>

          <TextField
            label="Comment (optional)"
            multiline
            rows={4}
            fullWidth
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your thoughts about this submission..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeReviewDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmitReview}
            disabled={!rating || createReviewMutation.isPending || updateReviewMutation.isPending}
          >
            {existingReviewId ? 'Update' : 'Submit'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
