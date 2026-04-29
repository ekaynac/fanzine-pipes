import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Chip,
  CircularProgress,
  IconButton,
  Tooltip,
  Alert,
  Snackbar,
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  Save as SaveIcon,
  Send as SendIcon,
  Check as AcceptIcon,
  Close as RejectIcon,
  Refresh as RefreshIcon,
  VisibilityOff as BlindIcon,
  NavigateBefore as PrevIcon,
  NavigateNext as NextIcon,
  Warning as UnsavedIcon,
} from '@mui/icons-material';
import toast from 'react-hot-toast';
import { submissionApi } from '../../services/api';
import { TiptapEditor } from '../../components/common/TiptapEditor';
import { useAuth } from '../../hooks/useAuth';
import type { SubmissionStatus, Submission } from '@mevzular/shared';

const statusColors: Record<SubmissionStatus, 'default' | 'info' | 'success' | 'error'> = {
  DRAFT: 'default',
  IN_REVIEW: 'info',
  ACCEPTED: 'success',
  REJECTED: 'error',
};

export function VerificationWorkbench() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'FANZINE_ADMIN';
  const isEditor = user?.role === 'EDITOR';

  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [hasChanges, setHasChanges] = useState(false);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [showUnsavedWarning, setShowUnsavedWarning] = useState(false);

  // Get filter params for navigation context
  const filterIssueId = searchParams.get('issueId');
  const filterStatus = searchParams.get('status');

  const { data: submission, isLoading, error } = useQuery({
    queryKey: ['submission', id],
    queryFn: () => submissionApi.get(Number(id)),
    enabled: !!id,
  });

  // Fetch all submissions for navigation
  const { data: allSubmissions } = useQuery({
    queryKey: ['submissions-nav', filterIssueId, filterStatus],
    queryFn: () => submissionApi.list(
      1,
      200,
      filterIssueId ? Number(filterIssueId) : undefined,
      filterStatus as SubmissionStatus || undefined
    ),
  });

  // Find current position and adjacent submissions
  const submissionIds = allSubmissions?.items?.map((s: Submission) => s.id) || [];
  const currentIndex = submissionIds.indexOf(Number(id));
  const prevId = currentIndex > 0 ? submissionIds[currentIndex - 1] : null;
  const nextId = currentIndex < submissionIds.length - 1 ? submissionIds[currentIndex + 1] : null;

  // Fetch file URL if submission has original file
  useEffect(() => {
    if (submission?.originalFileKey) {
      submissionApi.getFileUrl(submission.id)
        .then(setFileUrl)
        .catch(() => setFileUrl(null));
    }
  }, [submission?.originalFileKey, submission?.id]);

  // Initialize form when submission loads
  useEffect(() => {
    if (submission) {
      setTitle(submission.title);
      setAuthorName(submission.authorName);
      setContentHtml(submission.contentHtml || '');
      setHasChanges(false);
    }
  }, [submission]);

  const updateMutation = useMutation({
    mutationFn: (data: { title?: string; authorName?: string; contentHtml?: string; status?: SubmissionStatus }) =>
      submissionApi.update(Number(id), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submission', id] });
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      setHasChanges(false);
      toast.success('Submission saved');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const submitForReviewMutation = useMutation({
    mutationFn: () => submissionApi.submitForReview(Number(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submission', id] });
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      toast.success('Submission sent for review');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const handleSave = () => {
    updateMutation.mutate({ title, authorName, contentHtml });
  };

  const handleStatusChange = (status: SubmissionStatus) => {
    updateMutation.mutate({ status });
  };

  const handleContentChange = (html: string) => {
    setContentHtml(html);
    setHasChanges(true);
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    setHasChanges(true);
  };

  const handleAuthorChange = (value: string) => {
    setAuthorName(value);
    setHasChanges(true);
  };

  // Navigation functions
  const navigateToSubmission = useCallback((submissionId: number) => {
    const params = new URLSearchParams();
    if (filterIssueId) params.set('issueId', filterIssueId);
    if (filterStatus) params.set('status', filterStatus);
    const queryString = params.toString();
    navigate(`/workbench/${submissionId}${queryString ? `?${queryString}` : ''}`);
  }, [navigate, filterIssueId, filterStatus]);

  const goToPrev = useCallback(() => {
    if (hasChanges) {
      setShowUnsavedWarning(true);
      return;
    }
    if (prevId) navigateToSubmission(prevId);
  }, [prevId, hasChanges, navigateToSubmission]);

  const goToNext = useCallback(() => {
    if (hasChanges) {
      setShowUnsavedWarning(true);
      return;
    }
    if (nextId) navigateToSubmission(nextId);
  }, [nextId, hasChanges, navigateToSubmission]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + S to save
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (hasChanges && isAdmin) {
          handleSave();
        }
        return;
      }

      // Don't intercept if typing in input/textarea
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      // Arrow keys for navigation
      if (e.key === 'ArrowLeft' && e.altKey) {
        e.preventDefault();
        goToPrev();
      } else if (e.key === 'ArrowRight' && e.altKey) {
        e.preventDefault();
        goToNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasChanges, isAdmin, goToPrev, goToNext]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasChanges]);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !submission) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">Failed to load submission</Alert>
        <Button startIcon={<BackIcon />} onClick={() => navigate('/submissions')} sx={{ mt: 2 }}>
          Back to Submissions
        </Button>
      </Box>
    );
  }

  const hasOriginalFile = !!submission.originalFileKey;

  return (
    <Box sx={{ height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column' }}>
      {/* Blind Review Alert for Editors */}
      {isEditor && (
        <Alert severity="info" icon={<BlindIcon />} sx={{ mb: 2 }}>
          <strong>Blind Review Mode:</strong> Author name is hidden to ensure unbiased review.
        </Alert>
      )}

      {/* Header */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <IconButton onClick={() => navigate('/submissions')}>
            <BackIcon />
          </IconButton>
          <Typography variant="h5" sx={{ flex: 1 }}>
            Verification Workbench
          </Typography>

          {/* Navigation */}
          {submissionIds.length > 1 && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Tooltip title="Previous (Alt + Left)">
                <span>
                  <IconButton onClick={goToPrev} disabled={!prevId} size="small">
                    <PrevIcon />
                  </IconButton>
                </span>
              </Tooltip>
              <Typography variant="body2" color="text.secondary">
                {currentIndex + 1} / {submissionIds.length}
              </Typography>
              <Tooltip title="Next (Alt + Right)">
                <span>
                  <IconButton onClick={goToNext} disabled={!nextId} size="small">
                    <NextIcon />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          )}

          {/* Unsaved indicator */}
          {hasChanges && (
            <Tooltip title="Unsaved changes (Ctrl+S to save)">
              <Chip
                icon={<UnsavedIcon />}
                label="Unsaved"
                color="warning"
                size="small"
              />
            </Tooltip>
          )}

          <Chip
            label={submission.status}
            color={statusColors[submission.status]}
          />
        </Box>

        <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <TextField
            label="Title"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            size="small"
            sx={{ minWidth: 300 }}
            disabled={!isAdmin}
          />
          <TextField
            label="Author"
            value={authorName}
            onChange={(e) => handleAuthorChange(e.target.value)}
            size="small"
            sx={{ minWidth: 200 }}
            disabled={!isAdmin}
          />

          <Box sx={{ flex: 1 }} />

          {isAdmin && (
            <>
              <Button
                variant="outlined"
                startIcon={<SaveIcon />}
                onClick={handleSave}
                disabled={!hasChanges || updateMutation.isPending}
              >
                Save
              </Button>

              {submission.status === 'DRAFT' && (
                <Button
                  variant="contained"
                  startIcon={<SendIcon />}
                  onClick={() => submitForReviewMutation.mutate()}
                  disabled={submitForReviewMutation.isPending}
                >
                  Submit for Review
                </Button>
              )}

              {submission.status === 'IN_REVIEW' && (
                <>
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<AcceptIcon />}
                    onClick={() => handleStatusChange('ACCEPTED')}
                    disabled={updateMutation.isPending}
                  >
                    Accept
                  </Button>
                  <Button
                    variant="contained"
                    color="error"
                    startIcon={<RejectIcon />}
                    onClick={() => handleStatusChange('REJECTED')}
                    disabled={updateMutation.isPending}
                  >
                    Reject
                  </Button>
                </>
              )}
            </>
          )}
        </Box>
      </Paper>

      {/* Main Content - Split View or Full Width */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          gap: 2,
          overflow: 'hidden',
        }}
      >
        {/* Left Panel - File Preview (only if original file exists) */}
        {hasOriginalFile && (
          <Paper
            sx={{
              width: '50%',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                p: 1.5,
                borderBottom: 1,
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Typography variant="subtitle2">Original File</Typography>
              <Tooltip title="Refresh preview">
                <IconButton
                  size="small"
                  onClick={() => {
                    if (submission.originalFileKey) {
                      submissionApi.getFileUrl(submission.id)
                        .then(setFileUrl)
                        .catch(() => toast.error('Failed to load file'));
                    }
                  }}
                >
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
            <Box sx={{ flex: 1, overflow: 'auto' }}>
              {fileUrl ? (
                <iframe
                  src={`https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`}
                  style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                  }}
                  title="Document Preview"
                />
              ) : (
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    color: 'text.secondary',
                  }}
                >
                  <Typography>Loading preview...</Typography>
                </Box>
              )}
            </Box>
          </Paper>
        )}

        {/* Right Panel - Editor (full width if no original file) */}
        <Paper
          sx={{
            width: hasOriginalFile ? '50%' : '100%',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              p: 1.5,
              borderBottom: 1,
              borderColor: 'divider',
            }}
          >
            <Typography variant="subtitle2">
              {hasOriginalFile ? 'Extracted Content' : 'Content'}
              {!hasOriginalFile && (
                <Chip label="Manual Entry" size="small" sx={{ ml: 1 }} />
              )}
            </Typography>
          </Box>
          <Box sx={{ flex: 1, overflow: 'hidden' }}>
            <TiptapEditor
              content={contentHtml}
              onChange={handleContentChange}
              placeholder="Enter or edit the submission content..."
              editable={isAdmin}
            />
          </Box>
        </Paper>
      </Box>

      {/* Unsaved changes warning */}
      <Snackbar
        open={showUnsavedWarning}
        autoHideDuration={4000}
        onClose={() => setShowUnsavedWarning(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity="warning"
          onClose={() => setShowUnsavedWarning(false)}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                handleSave();
                setShowUnsavedWarning(false);
              }}
            >
              Save Now
            </Button>
          }
        >
          You have unsaved changes. Save before navigating.
        </Alert>
      </Snackbar>
    </Box>
  );
}
