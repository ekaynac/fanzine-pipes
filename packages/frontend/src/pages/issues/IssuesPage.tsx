import { useState } from 'react';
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
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Alert,
} from '@mui/material';
import {
  Add as AddIcon,
  MoreVert as MoreVertIcon,
  PlayArrow as ActivateIcon,
  Stop as CloseIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { DataGrid, type GridColDef, type GridRenderCellParams } from '@mui/x-data-grid';
import toast from 'react-hot-toast';
import { issueApi, submissionApi, tenantApi, type TenantWithStats } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import type { Issue, IssueStatus } from '@mevzular/shared';

type IssueWithCount = Issue & { submissionCount?: number };

const statusColors: Record<IssueStatus, 'default' | 'primary' | 'success' | 'error'> = {
  DRAFT: 'default',
  ACTIVE: 'success',
  CLOSED: 'error',
};

export function IssuesPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<IssueWithCount | null>(null);
  const [title, setTitle] = useState('');
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuIssue, setMenuIssue] = useState<IssueWithCount | null>(null);
  const [closeWarningOpen, setCloseWarningOpen] = useState(false);
  const [closeWarningIssue, setCloseWarningIssue] = useState<IssueWithCount | null>(null);
  const [pendingInReviewCount, setPendingInReviewCount] = useState(0);

  // Fetch tenants for super admin
  const { data: tenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantApi.list,
    enabled: isSuperAdmin,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['issues', page, pageSize],
    queryFn: () => issueApi.list(page + 1, pageSize),
  });

  const createMutation = useMutation({
    mutationFn: (title: string) => issueApi.create({ title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['issues'] });
      setCreateDialogOpen(false);
      setTitle('');
      toast.success('Issue created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, title }: { id: number; title: string }) =>
      issueApi.update(id, { title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['issues'] });
      setEditDialogOpen(false);
      setSelectedIssue(null);
      setTitle('');
      toast.success('Issue updated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const activateMutation = useMutation({
    mutationFn: ({ id, tenantId }: { id: number; tenantId?: number }) =>
      issueApi.activate(id, tenantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['issues'] });
      toast.success('Issue activated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const closeMutation = useMutation({
    mutationFn: ({ id, tenantId }: { id: number; tenantId?: number }) =>
      issueApi.close(id, tenantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['issues'] });
      toast.success('Issue closed successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, tenantId }: { id: number; tenantId?: number }) =>
      issueApi.delete(id, tenantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['issues'] });
      setDeleteDialogOpen(false);
      setSelectedIssue(null);
      toast.success('Issue deleted successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, issue: IssueWithCount) => {
    setMenuAnchor(event.currentTarget);
    setMenuIssue(issue);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setMenuIssue(null);
  };

  const handleEdit = () => {
    if (menuIssue) {
      setSelectedIssue(menuIssue);
      setTitle(menuIssue.title);
      setEditDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleActivate = () => {
    if (menuIssue) {
      activateMutation.mutate({
        id: menuIssue.id,
        tenantId: isSuperAdmin ? menuIssue.tenantId : undefined
      });
    }
    handleMenuClose();
  };

  const handleClose = async () => {
    if (!menuIssue) return;
    const issue = menuIssue;
    handleMenuClose();

    try {
      const result = await submissionApi.list(1, 1, issue.id, 'IN_REVIEW');
      if (result.total > 0) {
        setPendingInReviewCount(result.total);
        setCloseWarningIssue(issue);
        setCloseWarningOpen(true);
        return;
      }
    } catch {
      // If check fails, proceed with close anyway
    }

    closeMutation.mutate({
      id: issue.id,
      tenantId: isSuperAdmin ? issue.tenantId : undefined,
    });
  };

  const confirmClose = () => {
    if (closeWarningIssue) {
      closeMutation.mutate({
        id: closeWarningIssue.id,
        tenantId: isSuperAdmin ? closeWarningIssue.tenantId : undefined,
      });
    }
    setCloseWarningOpen(false);
    setCloseWarningIssue(null);
  };

  const handleDelete = () => {
    if (menuIssue) {
      setSelectedIssue(menuIssue);
      setDeleteDialogOpen(true);
    }
    handleMenuClose();
  };

  // Get tenant name for super admin view
  const getTenantName = (tenantId: number): string => {
    if (!isSuperAdmin || !tenants) return '';
    const tenant = tenants.find((t: TenantWithStats) => t.id === tenantId);
    return tenant?.name || `Tenant ${tenantId}`;
  };

  const columns: GridColDef<IssueWithCount>[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    ...(isSuperAdmin ? [{
      field: 'tenantId',
      headerName: 'Tenant',
      width: 150,
      renderCell: (params: GridRenderCellParams<IssueWithCount, number>) => (
        <Chip
          label={getTenantName(params.value || 0)}
          size="small"
          variant="outlined"
        />
      ),
    } as GridColDef<IssueWithCount>] : []),
    { field: 'title', headerName: 'Title', flex: 1, minWidth: 200 },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params: GridRenderCellParams<IssueWithCount, IssueStatus>) => (
        <Chip
          label={params.value}
          color={statusColors[params.value as IssueStatus]}
          size="small"
        />
      ),
    },
    {
      field: 'submissionCount',
      headerName: 'Submissions',
      width: 120,
      align: 'center',
      headerAlign: 'center',
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 180,
      renderCell: (params: GridRenderCellParams<IssueWithCount>) =>
        params.row.createdAt ? new Date(params.row.createdAt).toLocaleDateString() : '',
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 80,
      sortable: false,
      renderCell: (params: GridRenderCellParams<IssueWithCount>) => (
        <IconButton
          size="small"
          onClick={(e) => handleMenuOpen(e, params.row)}
        >
          <MoreVertIcon />
        </IconButton>
      ),
    },
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4">Issues</Typography>
          {isSuperAdmin && (
            <Typography variant="body2" color="text.secondary">
              Viewing all issues across all tenants
            </Typography>
          )}
        </Box>
        {!isSuperAdmin && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
          >
            New Issue
          </Button>
        )}
      </Box>

      {isSuperAdmin && (
        <Alert severity="info" sx={{ mb: 3 }}>
          As Super Admin, you can view and manage issues across all tenants.
          To create a new issue, go to the tenant management page and then access that tenant's issues.
        </Alert>
      )}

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
        <MenuItem onClick={handleEdit}>
          <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Edit</ListItemText>
        </MenuItem>
        {(menuIssue?.status === 'DRAFT' || menuIssue?.status === 'CLOSED') && (
          <MenuItem onClick={handleActivate}>
            <ListItemIcon><ActivateIcon fontSize="small" /></ListItemIcon>
            <ListItemText>{menuIssue?.status === 'CLOSED' ? 'Reactivate' : 'Activate'}</ListItemText>
          </MenuItem>
        )}
        {menuIssue?.status === 'ACTIVE' && (
          <MenuItem onClick={handleClose}>
            <ListItemIcon><CloseIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Close</ListItemText>
          </MenuItem>
        )}
        <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
          <ListItemIcon><DeleteIcon fontSize="small" color="error" /></ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
      </Menu>

      {/* Create Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Issue</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Title"
            fullWidth
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Issue #1 - January 2026"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => createMutation.mutate(title)}
            disabled={!title.trim() || createMutation.isPending}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Issue</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Title"
            fullWidth
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => selectedIssue && updateMutation.mutate({ id: selectedIssue.id, title })}
            disabled={!title.trim() || updateMutation.isPending}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Issue</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{selectedIssue?.title}"? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => selectedIssue && deleteMutation.mutate({
              id: selectedIssue.id,
              tenantId: isSuperAdmin ? selectedIssue.tenantId : undefined
            })}
            disabled={deleteMutation.isPending}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Close Warning Dialog */}
      <Dialog open={closeWarningOpen} onClose={() => setCloseWarningOpen(false)}>
        <DialogTitle>
          <Alert severity="warning" icon={false} sx={{ p: 0 }}>
            Pending Submissions Warning
          </Alert>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 1 }}>
            Issue <strong>"{closeWarningIssue?.title}"</strong> still has{' '}
            <strong>{pendingInReviewCount} submission{pendingInReviewCount > 1 ? 's' : ''}</strong> in review.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Closing this issue will leave those submissions unresolved. You can reactivate the issue later if needed.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCloseWarningOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="warning"
            onClick={confirmClose}
            disabled={closeMutation.isPending}
          >
            Close Anyway
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
