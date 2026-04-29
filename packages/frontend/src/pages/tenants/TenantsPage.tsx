import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Typography,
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
  Chip,
  Skeleton,
  Paper,
} from '@mui/material';
import {
  Add as AddIcon,
  MoreVert as MoreVertIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  People as PeopleIcon,
  Article as ArticleIcon,
  FolderOff as FolderOffIcon,
} from '@mui/icons-material';
import { DataGrid, type GridColDef, type GridRenderCellParams } from '@mui/x-data-grid';
import toast from 'react-hot-toast';
import { tenantApi, type TenantWithStats } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

export function TenantsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<TenantWithStats | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuTenant, setMenuTenant] = useState<TenantWithStats | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');

  const { data: tenants, isLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: () => tenantApi.list(),
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const createMutation = useMutation({
    mutationFn: (data: { name: string; slug: string }) => tenantApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      setCreateDialogOpen(false);
      resetForm();
      toast.success('Tenant created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { name?: string; slug?: string } }) =>
      tenantApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      setEditDialogOpen(false);
      setSelectedTenant(null);
      toast.success('Tenant updated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => tenantApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      setDeleteDialogOpen(false);
      setSelectedTenant(null);
      toast.success('Tenant deleted successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const resetForm = () => {
    setFormName('');
    setFormSlug('');
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, tenant: TenantWithStats) => {
    setMenuAnchor(event.currentTarget);
    setMenuTenant(tenant);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setMenuTenant(null);
  };

  const handleEdit = () => {
    if (menuTenant) {
      setSelectedTenant(menuTenant);
      setFormName(menuTenant.name);
      setFormSlug(menuTenant.slug);
      setEditDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleDelete = () => {
    if (menuTenant) {
      setSelectedTenant(menuTenant);
      setDeleteDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleCreateSubmit = () => {
    if (!formName.trim() || !formSlug.trim()) return;
    createMutation.mutate({ name: formName, slug: formSlug });
  };

  const handleUpdateSubmit = () => {
    if (!selectedTenant || !formName.trim() || !formSlug.trim()) return;
    updateMutation.mutate({
      id: selectedTenant.id,
      data: { name: formName, slug: formSlug },
    });
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  };

  const handleNameChange = (value: string, isCreate = false) => {
    setFormName(value);
    if (isCreate && !formSlug) {
      setFormSlug(generateSlug(value));
    }
  };

  // Only Super Admin can access this page
  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Access denied. Only Super Admins can manage tenants.
        </Alert>
      </Box>
    );
  }

  const columns: GridColDef<TenantWithStats>[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'name', headerName: 'Name', flex: 1, minWidth: 200 },
    { field: 'slug', headerName: 'Slug', width: 150 },
    {
      field: 'userCount',
      headerName: 'Users',
      width: 100,
      align: 'center',
      headerAlign: 'center',
      renderCell: (params: GridRenderCellParams<TenantWithStats, number>) => (
        <Chip
          icon={<PeopleIcon />}
          label={params.value}
          size="small"
          variant="outlined"
          color={(params.value || 0) > 0 ? 'primary' : 'default'}
        />
      ),
    },
    {
      field: 'issueCount',
      headerName: 'Issues',
      width: 100,
      align: 'center',
      headerAlign: 'center',
      renderCell: (params: GridRenderCellParams<TenantWithStats, number>) => (
        <Chip
          icon={<ArticleIcon />}
          label={params.value}
          size="small"
          variant="outlined"
          color={(params.value || 0) > 0 ? 'success' : 'default'}
        />
      ),
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 120,
      renderCell: (params: GridRenderCellParams<TenantWithStats>) =>
        params.row.createdAt ? new Date(params.row.createdAt).toLocaleDateString() : '',
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 80,
      sortable: false,
      renderCell: (params: GridRenderCellParams<TenantWithStats>) => (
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
        <Typography variant="h4">Tenant Management</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setCreateDialogOpen(true)}
        >
          Add Tenant
        </Button>
      </Box>

      <Alert severity="info" sx={{ mb: 3 }}>
        Tenants are isolated organizations. Each tenant has its own users, issues, and submissions.
      </Alert>

      {isLoading ? (
        <Paper sx={{ p: 2 }}>
          {[1, 2, 3].map((i) => (
            <Box key={i} sx={{ display: 'flex', gap: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Skeleton variant="text" width={50} />
              <Skeleton variant="text" width={200} />
              <Skeleton variant="text" width={120} />
              <Skeleton variant="rounded" width={80} height={24} />
              <Skeleton variant="rounded" width={80} height={24} />
              <Skeleton variant="text" width={100} />
            </Box>
          ))}
        </Paper>
      ) : tenants && tenants.length === 0 ? (
        <Paper
          sx={{
            p: 6,
            textAlign: 'center',
            bgcolor: 'background.paper',
          }}
        >
          <FolderOffIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
          <Typography variant="h6" color="text.secondary" gutterBottom>
            No Tenants Found
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Get started by creating your first tenant organization.
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
          >
            Create First Tenant
          </Button>
        </Paper>
      ) : (
        <DataGrid
          rows={tenants || []}
          columns={columns}
          pageSizeOptions={[10, 20, 50]}
          disableRowSelectionOnClick
          autoHeight
          initialState={{
            pagination: { paginationModel: { pageSize: 10 } },
          }}
          sx={{ bgcolor: 'background.paper' }}
        />
      )}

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
        <DialogTitle>Create New Tenant</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Name"
            fullWidth
            value={formName}
            onChange={(e) => handleNameChange(e.target.value, true)}
            helperText="The display name for this tenant"
          />
          <TextField
            margin="dense"
            label="Slug"
            fullWidth
            value={formSlug}
            onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            helperText="URL-friendly identifier (lowercase, alphanumeric, dashes only)"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setCreateDialogOpen(false); resetForm(); }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleCreateSubmit}
            disabled={!formName.trim() || !formSlug.trim() || createMutation.isPending}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={editDialogOpen}
        onClose={() => { setEditDialogOpen(false); setSelectedTenant(null); }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Edit Tenant</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Name"
            fullWidth
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
          />
          <TextField
            margin="dense"
            label="Slug"
            fullWidth
            value={formSlug}
            onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            helperText="Changing the slug may break existing links"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setEditDialogOpen(false); setSelectedTenant(null); }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleUpdateSubmit}
            disabled={!formName.trim() || !formSlug.trim() || updateMutation.isPending}
          >
            Update
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Tenant</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            This will permanently delete the tenant and all associated data (users, issues, submissions, reviews).
          </Alert>
          <Typography>
            Are you sure you want to delete "{selectedTenant?.name}"?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => selectedTenant && deleteMutation.mutate(selectedTenant.id)}
            disabled={deleteMutation.isPending}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
