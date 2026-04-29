import { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  Paper,
  Divider,
  Card,
  CardContent,
  Rating,
  Switch,
  FormControlLabel,
  CircularProgress,
  Stack,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  useTheme,
} from '@mui/material';
import {
  Print as PrintIcon,
  Language as WebsiteIcon,
  Cancel as RejectIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  Star as StarIcon,
  RateReview as ReviewIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import type { ReviewWithUser } from '@mevzular/shared';

type Decision = 'PRINT' | 'WEBSITE' | 'REJECT';

interface AdminReviewPanelProps {
  submissionTitle: string;
  authorName: string;
  averageRating: number | null;
  reviewCount: number;
  reviews: ReviewWithUser[];
  onDecision: (decision: Decision) => Promise<void>;
  onSkip?: () => void;
  isSubmitting?: boolean;
  pendingDecision?: Decision | null;
  onPendingDecisionChange?: (decision: Decision | null) => void;
}

export function AdminReviewPanel({
  submissionTitle,
  authorName,
  averageRating,
  reviewCount,
  reviews,
  onDecision,
  onSkip,
  isSubmitting = false,
  pendingDecision: controlledPending,
  onPendingDecisionChange,
}: AdminReviewPanelProps) {
  const [blindMode, setBlindMode] = useState(true);
  const [selectedDecision, setSelectedDecision] = useState<Decision | null>(null);
  const [internalPending, setInternalPending] = useState<Decision | null>(null);

  // Use controlled prop if provided, otherwise internal state
  const pendingDecision = controlledPending !== undefined ? controlledPending : internalPending;
  const setPendingDecision = (d: Decision | null) => {
    if (onPendingDecisionChange) {
      onPendingDecisionChange(d);
    } else {
      setInternalPending(d);
    }
  };

  const handleDecision = (decision: Decision) => {
    setPendingDecision(decision);
  };

  const confirmDecision = async () => {
    if (!pendingDecision) return;
    const decision = pendingDecision;
    setSelectedDecision(decision);
    setPendingDecision(null);
    await onDecision(decision);
    setSelectedDecision(null);
  };

  const decisionButtons = [
    {
      decision: 'PRINT' as const,
      label: 'Basılı',
      icon: <PrintIcon />,
      color: 'primary' as const,
      description: 'Basılı Sayıda Yayınla',
    },
    {
      decision: 'WEBSITE' as const,
      label: 'Site',
      icon: <WebsiteIcon />,
      color: 'info' as const,
      description: 'Web Sitesinde Yayınla',
    },
    {
      decision: 'REJECT' as const,
      label: 'Red',
      icon: <RejectIcon />,
      color: 'error' as const,
      description: 'Reddet',
    },
  ];

  const theme = useTheme();

  return (
    <Paper
      elevation={4}
      sx={{
        p: 3,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        overflowY: 'auto',
        borderRadius: 4,
        background: theme.palette.mode === 'dark'
          ? 'linear-gradient(180deg, rgba(30,30,30,1) 0%, rgba(18,18,18,1) 100%)'
          : 'linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(250,250,250,1) 100%)',
      }}
    >
      {/* Header */}
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', mb: 1 }}>
          <Typography variant="h6" fontWeight={600}>
            Yönetici Karar Paneli
          </Typography>
          <FormControlLabel
            control={
              <Switch
                checked={!blindMode}
                onChange={(e) => setBlindMode(!e.target.checked)}
                size="small"
              />
            }
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                {blindMode ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                <Typography variant="caption">
                  {blindMode ? 'Kör' : 'Açık'}
                </Typography>
              </Box>
            }
          />
        </Box>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          {submissionTitle}
        </Typography>
        {!blindMode && (
          <Typography variant="body2" color="primary.main" fontWeight={500}>
            Yazar: {authorName}
          </Typography>
        )}
        <Divider sx={{ mt: 2 }} />
      </Box>

      {/* Statistics */}
      <Card
        variant="outlined"
        elevation={2}
        sx={{
          background: theme.palette.mode === 'dark'
            ? `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`
            : `linear-gradient(135deg, ${theme.palette.primary.light} 0%, ${theme.palette.primary.main} 100%)`,
          borderRadius: 3,
          border: 'none',
        }}
      >
        <CardContent>
          <Typography
            variant="subtitle2"
            gutterBottom
            fontWeight={600}
            sx={{
              color: theme.palette.mode === 'dark' ? 'white' : 'primary.contrastText',
            }}
          >
            Değerlendirme İstatistikleri
          </Typography>
          <Box sx={{ display: 'flex', gap: 3, mt: 2 }}>
            <Box sx={{ textAlign: 'center' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, justifyContent: 'center' }}>
                <StarIcon sx={{ color: 'warning.light', fontSize: '1.5rem' }} />
                <Typography
                  variant="h4"
                  fontWeight={700}
                  sx={{ color: theme.palette.mode === 'dark' ? 'white' : 'primary.contrastText' }}
                >
                  {averageRating ? averageRating.toFixed(1) : '-'}
                </Typography>
              </Box>
              <Typography
                variant="caption"
                sx={{ color: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.9)' }}
              >
                Ortalama Puan
              </Typography>
            </Box>
            <Divider
              orientation="vertical"
              flexItem
              sx={{ bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.3)' }}
            />
            <Box sx={{ textAlign: 'center' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, justifyContent: 'center' }}>
                <ReviewIcon
                  sx={{ color: theme.palette.mode === 'dark' ? 'white' : 'primary.contrastText', fontSize: '1.5rem' }}
                />
                <Typography
                  variant="h4"
                  fontWeight={700}
                  sx={{ color: theme.palette.mode === 'dark' ? 'white' : 'primary.contrastText' }}
                >
                  {reviewCount}
                </Typography>
              </Box>
              <Typography
                variant="caption"
                sx={{ color: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.9)' }}
              >
                Değerlendirme Sayısı
              </Typography>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Reviews */}
      {reviews.length > 0 ? (
        <Box>
          <Typography variant="subtitle2" gutterBottom fontWeight={600}>
            Editör Değerlendirmeleri ({reviews.length})
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 300, overflowY: 'auto' }}>
            {reviews.map((review, index) => (
              <Card
                key={review.id}
                variant="outlined"
                elevation={1}
                sx={{
                  bgcolor: 'background.default',
                  borderRadius: 2,
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    elevation: 3,
                    transform: 'translateY(-1px)',
                  },
                }}
              >
                <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <PersonIcon sx={{ fontSize: '0.85rem', color: 'text.secondary' }} />
                      <Typography variant="caption" color="text.secondary">
                        {review.userEmail || `Editör #${index + 1}`}
                      </Typography>
                    </Box>
                    <Rating value={review.rating} size="small" readOnly />
                  </Box>
                  {review.comment && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      "{review.comment}"
                    </Typography>
                  )}
                </CardContent>
              </Card>
            ))}
          </Box>
        </Box>
      ) : (
        <Alert severity="info" sx={{ my: 1 }}>
          Henüz hiç değerlendirme yapılmamış.
        </Alert>
      )}

      {/* Decision Buttons */}
      <Box sx={{ mt: 'auto' }}>
        <Typography variant="subtitle2" gutterBottom fontWeight={600}>
          Nihai Karar
        </Typography>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
          Basılı ve Site seçenekleri birbirini dışlar (sadece biri seçilebilir)
        </Typography>
        <Stack spacing={1.5}>
          {decisionButtons.map((btn) => (
            <Button
              key={btn.decision}
              variant="contained"
              color={btn.color}
              size="large"
              fullWidth
              onClick={() => handleDecision(btn.decision)}
              disabled={isSubmitting}
              startIcon={
                selectedDecision === btn.decision ? <CircularProgress size={20} color="inherit" /> : btn.icon
              }
              sx={{
                py: 1.5,
                fontWeight: 600,
                justifyContent: 'flex-start',
                position: 'relative',
                minHeight: 64,
                borderRadius: 2,
                boxShadow: 2,
                '&:hover': {
                  boxShadow: 4,
                  transform: 'translateY(-2px)',
                },
                transition: 'all 0.2s ease',
              }}
            >
              <Box sx={{ flex: 1, textAlign: 'left' }}>
                <Typography variant="button" display="block">
                  {btn.label}
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.8, fontWeight: 400 }}>
                  {btn.description}
                </Typography>
              </Box>
            </Button>
          ))}
        </Stack>
        {onSkip && (
          <Button
            variant="outlined"
            size="large"
            fullWidth
            onClick={onSkip}
            disabled={isSubmitting}
            sx={{
              mt: 1.5,
              py: 1.5,
              minHeight: 48,
              borderRadius: 2,
              '&:hover': {
                transform: 'translateY(-1px)',
              },
              transition: 'all 0.2s ease',
            }}
          >
            Şimdilik Atla
          </Button>
        )}
      </Box>

      {/* Keyboard Shortcuts */}
      <Box sx={{ mt: 2 }}>
        <Typography variant="caption" color="text.secondary" display="block">
          <strong>Klavye Kısayolları:</strong> P: Basılı | W: Site | R: Red
        </Typography>
      </Box>

      {/* Decision Confirmation Dialog */}
      <Dialog
        open={pendingDecision !== null}
        onClose={() => setPendingDecision(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          Karar Onayı
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Aşağıdaki karar kalıcıdır ve geri alınamaz.
          </Typography>
          <Typography variant="body1" fontWeight={600}>
            "{submissionTitle}" adlı çalışma için:
          </Typography>
          <Box
            sx={{
              mt: 2,
              p: 2,
              borderRadius: 2,
              bgcolor: pendingDecision === 'REJECT' ? 'error.main' : pendingDecision === 'WEBSITE' ? 'info.main' : 'primary.main',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            {pendingDecision === 'PRINT' && <PrintIcon />}
            {pendingDecision === 'WEBSITE' && <WebsiteIcon />}
            {pendingDecision === 'REJECT' && <RejectIcon />}
            <Typography variant="subtitle1" fontWeight={600}>
              {pendingDecision === 'PRINT' && 'Basılı Sayıda Yayınla'}
              {pendingDecision === 'WEBSITE' && 'Web Sitesinde Yayınla'}
              {pendingDecision === 'REJECT' && 'Reddet'}
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingDecision(null)}>
            İptal
          </Button>
          <Button
            variant="contained"
            color={pendingDecision === 'REJECT' ? 'error' : pendingDecision === 'WEBSITE' ? 'info' : 'primary'}
            onClick={confirmDecision}
            disabled={isSubmitting}
          >
            Onaylan
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
