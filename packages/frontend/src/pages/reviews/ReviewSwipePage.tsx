import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  LinearProgress,
  Chip,
  Alert,
  Fade,
  Tooltip,
  Rating,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  ArrowBackIos as PrevIcon,
  ArrowForwardIos as NextIcon,
  Visibility as ViewIcon,
  VisibilityOff as BlindIcon,
  Keyboard as KeyboardIcon,
  CheckCircle as DoneIcon,
} from '@mui/icons-material';
import toast from 'react-hot-toast';
import { submissionApi, reviewApi, issueApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { EditorReviewPanel } from '../../components/review/EditorReviewPanel';
import { AdminReviewPanel } from '../../components/review/AdminReviewPanel';
import type { Submission, ReviewWithUser } from '@mevzular/shared';

type SubmissionWithStats = Submission & { reviewCount?: number; averageRating?: number | null };

export function ReviewSwipePage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isEditor = user?.role === 'EDITOR';
  const isAdmin = user?.role === 'FANZINE_ADMIN';

  // State
  const [currentIndex, setCurrentIndex] = useState(0);
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [existingReviewId, setExistingReviewId] = useState<number | null>(null);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [slideDirection, setSlideDirection] = useState<'left' | 'right' | null>(null);
  const [adminPendingDecision, setAdminPendingDecision] = useState<'PRINT' | 'WEBSITE' | 'REJECT' | null>(null);

  // Queries - Get ACTIVE issue first
  const { data: activeIssue } = useQuery({
    queryKey: ['active-issue'],
    queryFn: () => issueApi.getActive(),
  });

  // Fetch submissions only from ACTIVE issue
  const { data, isLoading } = useQuery({
    queryKey: ['submissions-for-review', activeIssue?.id],
    queryFn: () => submissionApi.list(1, 100, activeIssue?.id, 'IN_REVIEW'),
    enabled: !!activeIssue,
  });

  const submissions = (data?.items || []) as SubmissionWithStats[];
  const currentSubmission = submissions[currentIndex];
  const totalCount = submissions.length;
  const progress = totalCount > 0 ? ((currentIndex + 1) / totalCount) * 100 : 0;

  // Fetch reviews for current submission (for admin panel)
  const { data: reviews } = useQuery({
    queryKey: ['reviews', currentSubmission?.id],
    queryFn: () => reviewApi.list(currentSubmission!.id),
    enabled: !!currentSubmission && isAdmin,
  });

  // Check for existing review when submission changes
  useEffect(() => {
    if (currentSubmission) {
      setRating(null);
      setComment('');
      setExistingReviewId(null);

      reviewApi.getMy(currentSubmission.id)
        .then((review) => {
          if (review) {
            setRating(review.rating);
            setComment(review.comment || '');
            setExistingReviewId(review.id);
          }
        })
        .catch(() => {});
    }
  }, [currentSubmission?.id]);

  // Mutations
  const createReviewMutation = useMutation({
    mutationFn: (data: { submissionId: number; rating: number; comment?: string }) =>
      reviewApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions-for-review'] });
      toast.success('Review submitted!');
      goToNext();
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
      toast.success('Review updated!');
      goToNext();
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const decisionMutation = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'PRINT' | 'WEBSITE' | 'REJECT' }) =>
      submissionApi.decide(id, decision),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions-for-review'] });
      toast.success('Decision saved!');
      goToNext();
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  // Navigation handlers
  const goToPrev = useCallback(() => {
    if (currentIndex > 0) {
      setSlideDirection('right');
      setTimeout(() => {
        setCurrentIndex(currentIndex - 1);
        setSlideDirection(null);
      }, 150);
    }
  }, [currentIndex]);

  const goToNext = useCallback(() => {
    if (currentIndex < totalCount - 1) {
      setSlideDirection('left');
      setTimeout(() => {
        setCurrentIndex(currentIndex + 1);
        setSlideDirection(null);
      }, 150);
    }
  }, [currentIndex, totalCount]);

  const handleSubmitReview = useCallback(async (submittedRating: number, submittedComment: string) => {
    if (!currentSubmission) return;

    if (existingReviewId) {
      await updateReviewMutation.mutateAsync({
        id: existingReviewId,
        data: { rating: submittedRating, comment: submittedComment || undefined },
      });
    } else {
      await createReviewMutation.mutateAsync({
        submissionId: currentSubmission.id,
        rating: submittedRating,
        comment: submittedComment || undefined,
      });
    }
  }, [currentSubmission, existingReviewId, createReviewMutation, updateReviewMutation]);

  const handleAdminDecision = useCallback(async (decision: 'PRINT' | 'WEBSITE' | 'REJECT') => {
    if (!currentSubmission) return;
    await decisionMutation.mutateAsync({
      id: currentSubmission.id,
      decision,
    });
  }, [currentSubmission, decisionMutation]);

  const handleViewInWorkbench = () => {
    if (currentSubmission) {
      navigate(`/workbench/${currentSubmission.id}`);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in a text field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          goToPrev();
          break;
        case 'ArrowRight':
          e.preventDefault();
          goToNext();
          break;
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
          if (isEditor) {
            e.preventDefault();
            setRating(parseInt(e.key, 10));
          }
          break;
        case 'Enter':
          if (isEditor && rating) {
            e.preventDefault();
            handleSubmitReview(rating, comment);
          }
          break;
        case 'p':
        case 'P':
          if (isAdmin && currentSubmission) {
            e.preventDefault();
            setAdminPendingDecision('PRINT');
          }
          break;
        case 'w':
        case 'W':
          if (isAdmin && currentSubmission) {
            e.preventDefault();
            setAdminPendingDecision('WEBSITE');
          }
          break;
        case 'r':
        case 'R':
          if (isAdmin && currentSubmission) {
            e.preventDefault();
            setAdminPendingDecision('REJECT');
          }
          break;
        case 's':
        case 'S':
          e.preventDefault();
          goToNext();
          break;
        case 'v':
        case 'V':
          e.preventDefault();
          handleViewInWorkbench();
          break;
        case '?':
          e.preventDefault();
          setShowKeyboardHelp(!showKeyboardHelp);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goToPrev, goToNext, rating, comment, isEditor, isAdmin, currentSubmission, handleSubmitReview, handleAdminDecision, showKeyboardHelp]);

  if (isLoading || !activeIssue) {
    return (
      <Box sx={{ p: 3 }}>
        <LinearProgress />
        <Typography sx={{ mt: 2 }}>
          {!activeIssue ? 'No active issue found. Please activate an issue to start reviewing.' : 'Loading submissions...'}
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Paper
        elevation={3}
        sx={{
          p: { xs: 2, md: 3 },
          mb: 3,
          background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
          color: 'white',
          borderRadius: 3,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <IconButton onClick={() => navigate('/reviews')} sx={{ color: 'white' }}>
            <BackIcon />
          </IconButton>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h4" fontWeight={700}>
              Review Mode
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.85 }}>
              Active Issue: {activeIssue.title}
            </Typography>
          </Box>
          <Tooltip title="Keyboard shortcuts (?)">
            <IconButton onClick={() => setShowKeyboardHelp(!showKeyboardHelp)} sx={{ color: 'white' }}>
              <KeyboardIcon />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Progress Bar */}
        {totalCount > 0 && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body2" sx={{ opacity: 0.9 }}>
              {currentIndex + 1} of {totalCount}
            </Typography>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{
                flex: 1,
                height: 10,
                borderRadius: 5,
                bgcolor: 'rgba(255,255,255,0.2)',
                '& .MuiLinearProgress-bar': {
                  borderRadius: 5,
                  bgcolor: 'white',
                  transition: 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                },
              }}
            />
            <Chip
              label={`${Math.round(progress)}%`}
              size="small"
              sx={{
                bgcolor: progress === 100 ? 'success.main' : 'rgba(255,255,255,0.2)',
                color: 'white',
                fontWeight: 600,
                minWidth: 56,
              }}
            />
          </Box>
        )}
      </Paper>

      {/* Blind Review Alert */}
      {isEditor && (
        <Alert severity="info" icon={<BlindIcon />} sx={{ mb: 3, borderRadius: 2 }}>
          <strong>Blind Review Mode:</strong> Author names are hidden. Use keyboard: 1-5 for rating, Enter to submit, arrows to navigate.
        </Alert>
      )}

      {/* Keyboard Help */}
      <Fade in={showKeyboardHelp}>
        <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }} onClose={() => setShowKeyboardHelp(false)}>
          <Typography variant="subtitle2" gutterBottom>Keyboard Shortcuts:</Typography>
          <Box sx={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {isEditor && (
              <>
                <span><strong>1-5</strong>: Set rating</span>
                <span><strong>Enter</strong>: Submit review</span>
              </>
            )}
            {isAdmin && (
              <>
                <span><strong>P</strong>: Basili (Print)</span>
                <span><strong>W</strong>: Site (Website)</span>
                <span><strong>R</strong>: Red (Reject)</span>
              </>
            )}
            <span><strong>S</strong>: Skip</span>
            <span><strong>V</strong>: View in Workbench</span>
            <span><strong>&larr; &rarr;</strong>: Navigate</span>
          </Box>
        </Alert>
      </Fade>

      {/* Main Content */}
      {totalCount === 0 ? (
        <Paper sx={{ p: 4, textAlign: 'center', borderRadius: 4 }} elevation={4}>
          <DoneIcon sx={{ fontSize: 64, color: 'success.main', mb: 2 }} />
          <Typography variant="h5" gutterBottom fontWeight={600}>All caught up!</Typography>
          <Typography color="text.secondary">
            No submissions pending review. Check back later or select a different issue.
          </Typography>
        </Paper>
      ) : (
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            gap: 3,
            overflow: isMobile ? 'auto' : 'hidden',
          }}
        >
          {/* Left: Navigation + Content Preview */}
          <Box sx={{ flex: isMobile ? 'none' : 2, display: 'flex', flexDirection: 'column', minHeight: isMobile ? 400 : 'auto' }}>
            <Paper
              elevation={4}
              sx={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                borderRadius: 4,
                transform: slideDirection === 'left' ? 'translateX(-20px)' : slideDirection === 'right' ? 'translateX(20px)' : 'none',
                opacity: slideDirection ? 0.5 : 1,
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              {/* Submission Header */}
              <Box sx={{ p: 3, borderBottom: 1, borderColor: 'divider' }}>
                <Typography variant="h5" fontWeight={600} gutterBottom>
                  {currentSubmission?.title}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip
                    label={isEditor ? 'Anonymous' : currentSubmission?.authorName}
                    size="small"
                    variant="outlined"
                    sx={{ borderRadius: 2 }}
                  />
                  <Chip
                    label={currentSubmission?.originalFileKey ? 'From File' : 'Manual Entry'}
                    size="small"
                    variant="outlined"
                    sx={{ borderRadius: 2 }}
                  />
                  {currentSubmission?.averageRating && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Rating value={currentSubmission.averageRating} size="small" readOnly precision={0.5} />
                      <Typography variant="caption">({currentSubmission.reviewCount})</Typography>
                    </Box>
                  )}
                  {existingReviewId && (
                    <Chip label="You reviewed this" size="small" color="success" sx={{ borderRadius: 2 }} />
                  )}
                </Box>
              </Box>

              {/* Content Preview */}
              <Fade in={!slideDirection} timeout={300}>
                <Box
                  sx={{
                    flex: 1,
                    overflow: 'auto',
                    p: 3,
                    bgcolor: 'background.default',
                    '& img': { maxWidth: '100%' },
                  }}
                >
                  {currentSubmission?.contentHtml ? (
                    <Box
                      sx={{
                        fontSize: '1.1rem',
                        lineHeight: 1.8,
                        color: 'text.primary',
                        '& p': { mb: 2 },
                      }}
                      dangerouslySetInnerHTML={{ __html: currentSubmission.contentHtml }}
                    />
                  ) : (
                    <Typography color="text.secondary" sx={{ fontStyle: 'italic' }}>
                      No content preview available. Click &quot;View in Workbench&quot; to see the original file.
                    </Typography>
                  )}
                </Box>
              </Fade>

              {/* Navigation Footer */}
              <Box
                sx={{
                  p: 2,
                  borderTop: 1,
                  borderColor: 'divider',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: isMobile ? 'wrap' : 'nowrap',
                  gap: 1,
                }}
              >
                <Button
                  startIcon={<PrevIcon />}
                  onClick={goToPrev}
                  disabled={currentIndex === 0}
                  sx={{ minHeight: 48 }}
                >
                  Previous
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<ViewIcon />}
                  onClick={handleViewInWorkbench}
                  sx={{ minHeight: 48 }}
                >
                  View in Workbench
                </Button>
                <Button
                  endIcon={<NextIcon />}
                  onClick={goToNext}
                  disabled={currentIndex >= totalCount - 1}
                  sx={{ minHeight: 48 }}
                >
                  Next
                </Button>
              </Box>
            </Paper>
          </Box>

          {/* Right: Review Panel (Role-based) */}
          <Box sx={{ width: isMobile ? '100%' : 400, flexShrink: 0 }}>
            {isEditor ? (
              <EditorReviewPanel
                submissionId={currentSubmission.id}
                submissionTitle={currentSubmission.title}
                existingRating={rating || undefined}
                existingComment={comment}
                onSubmit={handleSubmitReview}
                onSkip={currentIndex < totalCount - 1 ? goToNext : undefined}
                isSubmitting={createReviewMutation.isPending || updateReviewMutation.isPending}
              />
            ) : isAdmin ? (
              <AdminReviewPanel
                submissionTitle={currentSubmission.title}
                authorName={currentSubmission.authorName}
                averageRating={currentSubmission.averageRating || null}
                reviewCount={currentSubmission.reviewCount || 0}
                reviews={(reviews || []) as ReviewWithUser[]}
                onDecision={handleAdminDecision}
                onSkip={currentIndex < totalCount - 1 ? goToNext : undefined}
                isSubmitting={decisionMutation.isPending}
                pendingDecision={adminPendingDecision}
                onPendingDecisionChange={setAdminPendingDecision}
              />
            ) : null}
          </Box>
        </Box>
      )}
    </Box>
  );
}
