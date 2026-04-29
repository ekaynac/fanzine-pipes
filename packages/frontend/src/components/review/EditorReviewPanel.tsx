import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Rating,
  Paper,
  Divider,
  CircularProgress,
  useTheme,
} from '@mui/material';
import {
  Star as StarIcon,
  StarBorder as StarBorderIcon,
  Send as SendIcon,
} from '@mui/icons-material';

interface EditorReviewPanelProps {
  submissionId: number;
  submissionTitle: string;
  existingRating?: number;
  existingComment?: string;
  onSubmit: (rating: number, comment: string) => Promise<void>;
  onSkip?: () => void;
  isSubmitting?: boolean;
}

export function EditorReviewPanel({
  submissionId,
  submissionTitle,
  existingRating,
  existingComment,
  onSubmit,
  onSkip,
  isSubmitting = false,
}: EditorReviewPanelProps) {
  const [rating, setRating] = useState<number>(existingRating || 0);
  const [comment, setComment] = useState(existingComment || '');
  const [hoverRating, setHoverRating] = useState<number>(0);

  useEffect(() => {
    setRating(existingRating || 0);
    setComment(existingComment || '');
  }, [submissionId, existingRating, existingComment]);

  const handleSubmit = async () => {
    if (rating === 0) {
      return; // Rating is required
    }
    await onSubmit(rating, comment.trim());
  };

  const ratingLabels: { [key: number]: string } = {
    1: 'Zayıf',
    2: 'Orta',
    3: 'İyi',
    4: 'Çok İyi',
    5: 'Mükemmel',
  };

  const theme = useTheme();

  return (
    <Paper
      elevation={4}
      sx={{
        p: 3,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        borderRadius: 4,
        background: theme.palette.mode === 'dark'
          ? 'linear-gradient(180deg, rgba(30,30,30,1) 0%, rgba(18,18,18,1) 100%)'
          : 'linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(250,250,250,1) 100%)',
      }}
    >
      {/* Header */}
      <Box>
        <Typography variant="h6" gutterBottom fontWeight={600}>
          Değerlendirme
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {submissionTitle}
        </Typography>
        <Divider />
      </Box>

      {/* Rating Section */}
      <Box>
        <Typography variant="subtitle2" gutterBottom fontWeight={500}>
          Puan <Typography component="span" color="error.main">*</Typography>
        </Typography>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 1,
            py: 2,
          }}
        >
          <Rating
            value={rating}
            onChange={(_, newValue) => setRating(newValue || 0)}
            onChangeActive={(_, newHover) => setHoverRating(newHover)}
            size="large"
            icon={<StarIcon fontSize="inherit" />}
            emptyIcon={<StarBorderIcon fontSize="inherit" />}
            sx={{
              fontSize: '3.5rem',
              '& .MuiRating-icon': {
                color: 'warning.main',
                transition: 'transform 0.2s ease, color 0.2s ease',
              },
              '& .MuiRating-icon:hover': {
                transform: 'scale(1.1)',
              },
            }}
          />
          <Typography variant="body1" color="primary.main" fontWeight={500}>
            {rating > 0 && (ratingLabels[hoverRating || rating] || '')}
          </Typography>
        </Box>
      </Box>

      {/* Comment Section */}
      <Box sx={{ flex: 1 }}>
        <Typography variant="subtitle2" gutterBottom fontWeight={500}>
          Yorum <Typography component="span" color="text.secondary">(İsteğe Bağlı)</Typography>
        </Typography>
        <TextField
          fullWidth
          multiline
          rows={6}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Yapıcı geri bildirim ekleyin..."
          variant="outlined"
          helperText={`${comment.length} karakter`}
          sx={{
            '& .MuiOutlinedInput-root': {
              bgcolor: 'background.default',
            },
          }}
        />
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Button
          variant="contained"
          size="large"
          fullWidth
          onClick={handleSubmit}
          disabled={rating === 0 || isSubmitting}
          startIcon={isSubmitting ? <CircularProgress size={20} /> : <SendIcon />}
          sx={{
            py: 1.5,
            fontWeight: 600,
            minHeight: 48,
            boxShadow: 2,
            '&:hover': {
              boxShadow: 4,
              transform: 'translateY(-1px)',
            },
            transition: 'all 0.2s ease',
          }}
        >
          {isSubmitting ? 'Gönderiliyor...' : 'Değerlendirmeyi Gönder'}
        </Button>
        {onSkip && (
          <Button
            variant="outlined"
            size="large"
            fullWidth
            onClick={onSkip}
            disabled={isSubmitting}
            sx={{ py: 1.5 }}
          >
            Şimdilik Atla
          </Button>
        )}
      </Box>

      {/* Keyboard Shortcuts Hint */}
      <Box sx={{ mt: 'auto', pt: 2 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          <strong>Klavye Kısayolları:</strong> 1-5: Puan Ver | Enter: Gönder
        </Typography>
      </Box>
    </Paper>
  );
}
