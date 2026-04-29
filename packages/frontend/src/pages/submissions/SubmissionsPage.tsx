import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Typography,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem as MuiMenuItem,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Rating,
  Tabs,
  Tab,
  Alert,
  LinearProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  MoreVert as MoreVertIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  RateReview as ReviewIcon,
  Send as SendIcon,
  UploadFile as UploadFileIcon,
  Description as ManualIcon,
  CloudUpload as BatchUploadIcon,
} from '@mui/icons-material';
import { DataGrid, type GridColDef, type GridRenderCellParams } from '@mui/x-data-grid';
import toast from 'react-hot-toast';
import { submissionApi, issueApi } from '../../services/api';
import type { Submission, SubmissionStatus, Issue } from '@mevzular/shared';

type SubmissionWithStats = Submission & { reviewCount?: number; averageRating?: number | null };

const statusColors: Record<SubmissionStatus, 'default' | 'info' | 'success' | 'error'> = {
  DRAFT: 'default',
  IN_REVIEW: 'info',
  ACCEPTED: 'success',
  REJECTED: 'error',
};

export function SubmissionsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [filterIssueId, setFilterIssueId] = useState<number | ''>('');
  const [filterStatus, setFilterStatus] = useState<SubmissionStatus | ''>('');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState<SubmissionWithStats | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuSubmission, setMenuSubmission] = useState<SubmissionWithStats | null>(null);

  // Dialog tab state
  const [dialogTab, setDialogTab] = useState(0);

  // Form state
  const [formIssueId, setFormIssueId] = useState<number | ''>('');
  const [formTitle, setFormTitle] = useState('');
  const [formAuthorName, setFormAuthorName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(false);

  // Batch upload state
  const [batchDialogOpen, setBatchDialogOpen] = useState(false);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [batchIssueId, setBatchIssueId] = useState<number | ''>('');
  const batchFileInputRef = useRef<HTMLInputElement>(null);

  const { data: issuesData } = useQuery({
    queryKey: ['issues-for-select'],
    queryFn: () => issueApi.list(1, 100),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['submissions', page, pageSize, filterIssueId, filterStatus],
    queryFn: () =>
      submissionApi.list(
        page + 1,
        pageSize,
        filterIssueId || undefined,
        filterStatus || undefined
      ),
  });

  const createMutation = useMutation({
    mutationFn: (data: { issueId: number; title: string; authorName: string }) =>
      submissionApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setCreateDialogOpen(false);
      resetForm();
      toast.success('Submission created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const uploadMutation = useMutation({
    mutationFn: ({ file, data }: { file: File; data: { issueId: number; title: string; authorName: string } }) =>
      submissionApi.upload(file, data),
    onMutate: () => {
      setUploadProgress(true);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setCreateDialogOpen(false);
      resetForm();
      toast.success('File uploaded and submission created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
    onSettled: () => {
      setUploadProgress(false);
    },
  });

  const batchUploadMutation = useMutation({
    mutationFn: ({ files, issueId }: { files: File[]; issueId: number }) =>
      submissionApi.batchUpload(files, issueId),
    onMutate: () => {
      setUploadProgress(true);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setBatchDialogOpen(false);
      resetBatchForm();
      const successful = result.results.filter(r => r.success).length;
      const failed = result.results.filter(r => !r.success).length;
      if (failed > 0) {
        toast.success(`${successful} file(s) uploaded. ${failed} failed.`);
      } else {
        toast.success(`${successful} file(s) uploaded successfully`);
      }
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
    onSettled: () => {
      setUploadProgress(false);
    },
  });

  const submitForReviewMutation = useMutation({
    mutationFn: (id: number) => submissionApi.submitForReview(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast.success('Submission sent for review');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => submissionApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setDeleteDialogOpen(false);
      setSelectedSubmission(null);
      toast.success('Submission deleted successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const resetForm = () => {
    setFormIssueId('');
    setFormTitle('');
    setFormAuthorName('');
    setSelectedFile(null);
    setDialogTab(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const resetBatchForm = () => {
    setBatchFiles([]);
    setBatchIssueId('');
    if (batchFileInputRef.current) {
      batchFileInputRef.current.value = '';
    }
  };

  const handleBatchFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      setBatchFiles(Array.from(files));
    }
  };

  const handleBatchUpload = () => {
    if (!batchIssueId || batchFiles.length === 0) return;
    batchUploadMutation.mutate({ files: batchFiles, issueId: batchIssueId });
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, submission: SubmissionWithStats) => {
    setMenuAnchor(event.currentTarget);
    setMenuSubmission(submission);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setMenuSubmission(null);
  };

  const handleOpenWorkbench = () => {
    if (menuSubmission) {
      navigate(`/workbench/${menuSubmission.id}`);
    }
    handleMenuClose();
  };

  const handleSubmitForReview = () => {
    if (menuSubmission) {
      submitForReviewMutation.mutate(menuSubmission.id);
    }
    handleMenuClose();
  };

  const handleDelete = () => {
    if (menuSubmission) {
      setSelectedSubmission(menuSubmission);
      setDeleteDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      // Auto-fill title from filename if empty
      if (!formTitle) {
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        setFormTitle(nameWithoutExt);
      }
    }
  };

  const handleSubmit = () => {
    if (!formIssueId || !formTitle.trim() || !formAuthorName.trim()) return;

    if (dialogTab === 0 && selectedFile) {
      // File upload
      uploadMutation.mutate({
        file: selectedFile,
        data: {
          issueId: formIssueId,
          title: formTitle,
          authorName: formAuthorName,
        },
      });
    } else {
      // Manual entry
      createMutation.mutate({
        issueId: formIssueId,
        title: formTitle,
        authorName: formAuthorName,
      });
    }
  };

  const issues = issuesData?.items || [];

  const columns: GridColDef<SubmissionWithStats>[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'title', headerName: 'Title', flex: 1, minWidth: 200 },
    { field: 'authorName', headerName: 'Author', width: 150 },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params: GridRenderCellParams<SubmissionWithStats, SubmissionStatus>) => (
        <Chip
          label={params.value}
          color={statusColors[params.value as SubmissionStatus]}
          size="small"
        />
      ),
    },
    {
      field: 'averageRating',
      headerName: 'Rating',
      width: 140,
      renderCell: (params: GridRenderCellParams<SubmissionWithStats, number | null>) => (
        params.value ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Rating value={params.value} precision={0.5} size="small" readOnly />
            <Typography variant="caption">({params.row.reviewCount})</Typography>
          </Box>
        ) : (
          <Typography variant="caption" color="text.secondary">No reviews</Typography>
        )
      ),
    },
    {
      field: 'originalFileKey',
      headerName: 'Source',
      width: 100,
      renderCell: (params: GridRenderCellParams<SubmissionWithStats, string | null>) => (
        <Chip
          label={params.value ? 'File' : 'Manual'}
          variant="outlined"
          size="small"
        />
      ),
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 120,
      renderCell: (params: GridRenderCellParams<SubmissionWithStats>) =>
        params.row.createdAt ? new Date(params.row.createdAt).toLocaleDateString() : '',
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 80,
      sortable: false,
      renderCell: (params: GridRenderCellParams<SubmissionWithStats>) => (
        <IconButton
          size="small"
          onClick={(e) => handleMenuOpen(e, params.row)}
        >
          <MoreVertIcon />
        </IconButton>
      ),
    },
  ];

  const isFormValid = formIssueId && formTitle.trim() && formAuthorName.trim() &&
    (dialogTab === 1 || selectedFile);

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Submissions</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<BatchUploadIcon />}
            onClick={() => setBatchDialogOpen(true)}
          >
            Batch Upload
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
          >
            New Submission
          </Button>
        </Box>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Filter by Issue</InputLabel>
          <Select
            value={filterIssueId}
            label="Filter by Issue"
            onChange={(e) => setFilterIssueId(e.target.value as number | '')}
          >
            <MuiMenuItem value="">All Issues</MuiMenuItem>
            {issues.map((issue: Issue) => (
              <MuiMenuItem key={issue.id} value={issue.id}>
                {issue.title}
              </MuiMenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Filter by Status</InputLabel>
          <Select
            value={filterStatus}
            label="Filter by Status"
            onChange={(e) => setFilterStatus(e.target.value as SubmissionStatus | '')}
          >
            <MuiMenuItem value="">All Statuses</MuiMenuItem>
            <MuiMenuItem value="DRAFT">Draft</MuiMenuItem>
            <MuiMenuItem value="IN_REVIEW">In Review</MuiMenuItem>
            <MuiMenuItem value="ACCEPTED">Accepted</MuiMenuItem>
            <MuiMenuItem value="REJECTED">Rejected</MuiMenuItem>
          </Select>
        </FormControl>
      </Box>

      <DataGrid
        rows={data?.items || []}
        columns={columns}
        loading={isLoading}
        paginationMode="server"
        rowCount={data?.total || 0}
        paginationModel={{ page, pageSize }}
        onPaginationModelChange={(model) => {
          setPage(model.page);
          setPageSize(model.pageSize);
        }}
        pageSizeOptions={[10, 20, 50]}
        disableRowSelectionOnClick
        autoHeight
        sx={{ bgcolor: 'background.paper' }}
      />

      {/* Actions Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleOpenWorkbench}>
          <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Open in Workbench</ListItemText>
        </MenuItem>
        {menuSubmission?.status === 'DRAFT' && (
          <MenuItem onClick={handleSubmitForReview}>
            <ListItemIcon><SendIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Submit for Review</ListItemText>
          </MenuItem>
        )}
        {menuSubmission?.status === 'IN_REVIEW' && (
          <MenuItem onClick={handleOpenWorkbench}>
            <ListItemIcon><ReviewIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Review</ListItemText>
          </MenuItem>
        )}
        <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
          <ListItemIcon><DeleteIcon fontSize="small" color="error" /></ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
      </Menu>

      {/* Create Dialog */}
      <Dialog
        open={createDialogOpen}
        onClose={() => { setCreateDialogOpen(false); resetForm(); }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Create New Submission</DialogTitle>
        <DialogContent>
          <Tabs
            value={dialogTab}
            onChange={(_, v) => setDialogTab(v)}
            sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab icon={<UploadFileIcon />} label="Upload File" iconPosition="start" />
            <Tab icon={<ManualIcon />} label="Manual Entry" iconPosition="start" />
          </Tabs>

          {dialogTab === 0 && (
            <Box sx={{ mb: 3 }}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,.pdf"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
                id="file-upload"
              />
              <label htmlFor="file-upload">
                <Button
                  variant="outlined"
                  component="span"
                  startIcon={<UploadFileIcon />}
                  fullWidth
                  sx={{ py: 2 }}
                >
                  {selectedFile ? selectedFile.name : 'Select .docx or .pdf file'}
                </Button>
              </label>
              {selectedFile && (
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                  Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </Typography>
              )}
              {uploadProgress && <LinearProgress sx={{ mt: 2 }} />}
            </Box>
          )}

          {dialogTab === 1 && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Manual entries can be edited in the Verification Workbench after creation.
            </Alert>
          )}

          <FormControl fullWidth margin="dense">
            <InputLabel>Issue *</InputLabel>
            <Select
              value={formIssueId}
              label="Issue *"
              onChange={(e) => setFormIssueId(e.target.value as number)}
            >
              {issues.map((issue: Issue) => (
                <MuiMenuItem key={issue.id} value={issue.id}>
                  {issue.title}
                </MuiMenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            margin="dense"
            label="Title *"
            fullWidth
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
          />
          <TextField
            margin="dense"
            label="Author Name *"
            fullWidth
            value={formAuthorName}
            onChange={(e) => setFormAuthorName(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setCreateDialogOpen(false); resetForm(); }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={!isFormValid || createMutation.isPending || uploadMutation.isPending}
          >
            {dialogTab === 0 ? 'Upload & Create' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Submission</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{selectedSubmission?.title}"? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => selectedSubmission && deleteMutation.mutate(selectedSubmission.id)}
            disabled={deleteMutation.isPending}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Batch Upload Dialog */}
      <Dialog
        open={batchDialogOpen}
        onClose={() => { setBatchDialogOpen(false); resetBatchForm(); }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Batch Upload Submissions</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Upload multiple .docx or .pdf files at once. Each file will create a separate submission in DRAFT status.
            Author names default to "Unknown Author" and can be updated in the Workbench.
          </Alert>

          <FormControl fullWidth margin="dense" sx={{ mb: 2 }}>
            <InputLabel>Issue *</InputLabel>
            <Select
              value={batchIssueId}
              label="Issue *"
              onChange={(e) => setBatchIssueId(e.target.value as number)}
            >
              {issues.map((issue: Issue) => (
                <MuiMenuItem key={issue.id} value={issue.id}>
                  {issue.title}
                </MuiMenuItem>
              ))}
            </Select>
          </FormControl>

          <input
            ref={batchFileInputRef}
            type="file"
            accept=".docx,.pdf"
            multiple
            onChange={handleBatchFileSelect}
            style={{ display: 'none' }}
            id="batch-file-upload"
          />
          <label htmlFor="batch-file-upload">
            <Button
              variant="outlined"
              component="span"
              startIcon={<BatchUploadIcon />}
              fullWidth
              sx={{ py: 2 }}
            >
              {batchFiles.length > 0
                ? `${batchFiles.length} file(s) selected`
                : 'Select multiple .docx or .pdf files'}
            </Button>
          </label>

          {batchFiles.length > 0 && (
            <Box sx={{ mt: 2, maxHeight: 200, overflow: 'auto' }}>
              <Typography variant="subtitle2" gutterBottom>Selected files:</Typography>
              {batchFiles.map((file, index) => (
                <Typography key={index} variant="body2" color="text.secondary">
                  {file.name} ({(file.size / 1024).toFixed(1)} KB)
                </Typography>
              ))}
            </Box>
          )}

          {uploadProgress && <LinearProgress sx={{ mt: 2 }} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setBatchDialogOpen(false); resetBatchForm(); }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleBatchUpload}
            disabled={!batchIssueId || batchFiles.length === 0 || batchUploadMutation.isPending}
          >
            Upload {batchFiles.length > 0 ? `${batchFiles.length} Files` : ''}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
