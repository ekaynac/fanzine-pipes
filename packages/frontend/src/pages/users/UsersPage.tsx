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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Menu,
  ListItemIcon,
  ListItemText,
  Alert,
  Snackbar,
} from '@mui/material';
import {
  Add as AddIcon,
  MoreVert as MoreVertIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Email as EmailIcon,
  ContentCopy as CopyIcon,
} from '@mui/icons-material';
import { DataGrid, type GridColDef, type GridRenderCellParams } from '@mui/x-data-grid';
import toast from 'react-hot-toast';
import { userApi, type UserWithStatus } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

type UserRole = 'FANZINE_ADMIN' | 'EDITOR';

const roleColors: Record<string, 'primary' | 'secondary' | 'default'> = {
  SUPER_ADMIN: 'primary',
  FANZINE_ADMIN: 'secondary',
  EDITOR: 'default',
};

const roleLabels: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  FANZINE_ADMIN: 'Fanzine Admin',
  EDITOR: 'Editor',
};

export function UsersPage() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();

  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserWithStatus | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuUser, setMenuUser] = useState<UserWithStatus | null>(null);
  const [invitationUrl, setInvitationUrl] = useState<string | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);

  // Form state
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('EDITOR');

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => userApi.list(),
  });

  const inviteMutation = useMutation({
    mutationFn: (data: { email: string; role: UserRole }) => userApi.invite(data),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setInviteDialogOpen(false);
      resetForm();
      setInvitationUrl(window.location.origin + result.invitationUrl);
      setSnackbarOpen(true);
      toast.success('Invitation sent successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const resendInvitationMutation = useMutation({
    mutationFn: (id: number) => userApi.resendInvitation(id),
    onSuccess: (result) => {
      setInvitationUrl(window.location.origin + result.invitationUrl);
      setSnackbarOpen(true);
      toast.success('Invitation resent successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { role?: UserRole } }) =>
      userApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setEditDialogOpen(false);
      setSelectedUser(null);
      toast.success('User updated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => userApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setDeleteDialogOpen(false);
      setSelectedUser(null);
      toast.success('User deleted successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const resetForm = () => {
    setFormEmail('');
    setFormRole('EDITOR');
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, user: UserWithStatus) => {
    setMenuAnchor(event.currentTarget);
    setMenuUser(user);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setMenuUser(null);
  };

  const handleEdit = () => {
    if (menuUser) {
      setSelectedUser(menuUser);
      setFormRole(menuUser.role as UserRole);
      setEditDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleResendInvitation = () => {
    if (menuUser) {
      resendInvitationMutation.mutate(menuUser.id);
    }
    handleMenuClose();
  };

  const handleDelete = () => {
    if (menuUser) {
      setSelectedUser(menuUser);
      setDeleteDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleInviteSubmit = () => {
    if (!formEmail.trim()) return;
    inviteMutation.mutate({ email: formEmail, role: formRole });
  };

  const handleUpdateSubmit = () => {
    if (!selectedUser) return;
    updateMutation.mutate({ id: selectedUser.id, data: { role: formRole } });
  };

  const handleCopyInvitationUrl = () => {
    if (invitationUrl) {
      navigator.clipboard.writeText(invitationUrl);
      toast.success('Invitation URL copied to clipboard');
    }
  };

  const columns: GridColDef<UserWithStatus>[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'email', headerName: 'Email', flex: 1, minWidth: 200 },
    {
      field: 'role',
      headerName: 'Role',
      width: 140,
      renderCell: (params: GridRenderCellParams<UserWithStatus, string>) => (
        <Chip
          label={roleLabels[params.value || ''] || params.value}
          color={roleColors[params.value || ''] || 'default'}
          size="small"
        />
      ),
    },
    {
      field: 'invitationPending',
      headerName: 'Status',
      width: 130,
      renderCell: (params: GridRenderCellParams<UserWithStatus, boolean>) => (
        <Chip
          label={params.value ? 'Pending' : 'Active'}
          color={params.value ? 'warning' : 'success'}
          variant="outlined"
          size="small"
        />
      ),
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 120,
      renderCell: (params: GridRenderCellParams<UserWithStatus>) =>
        params.row.createdAt ? new Date(params.row.createdAt).toLocaleDateString() : '',
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 80,
      sortable: false,
      renderCell: (params: GridRenderCellParams<UserWithStatus>) => {
        // Don't show actions for current user or super admins (unless current user is super admin)
        const isSelf = params.row.id === currentUser?.id;
        const isSuperAdmin = params.row.role === 'SUPER_ADMIN';
        const currentIsSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

        if (isSelf || (isSuperAdmin && !currentIsSuperAdmin)) {
          return null;
        }

        return (
          <IconButton
            size="small"
            onClick={(e) => handleMenuOpen(e, params.row)}
          >
            <MoreVertIcon />
          </IconButton>
        );
      },
    },
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">User Management</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setInviteDialogOpen(true)}
        >
          Invite User
        </Button>
      </Box>

      <DataGrid
        rows={users || []}
        columns={columns}
        loading={isLoading}
        pageSizeOptions={[10, 20, 50]}
        disableRowSelectionOnClick
        autoHeight
        initialState={{
          pagination: { paginationModel: { pageSize: 10 } },
        }}
        sx={{ bgcolor: 'background.paper' }}
      />

      {/* Actions Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
      >
        {menuUser?.invitationPending && (
          <MenuItem onClick={handleResendInvitation}>
            <ListItemIcon><EmailIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Resend Invitation</ListItemText>
          </MenuItem>
        )}
        {menuUser?.role !== 'SUPER_ADMIN' && (
          <MenuItem onClick={handleEdit}>
            <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Change Role</ListItemText>
          </MenuItem>
        )}
        <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
          <ListItemIcon><DeleteIcon fontSize="small" color="error" /></ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
      </Menu>

      {/* Invite Dialog */}
      <Dialog
        open={inviteDialogOpen}
        onClose={() => { setInviteDialogOpen(false); resetForm(); }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Invite New User</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            An invitation link will be generated for the user to set their password.
          </Alert>
          <TextField
            autoFocus
            margin="dense"
            label="Email Address"
            type="email"
            fullWidth
            value={formEmail}
            onChange={(e) => setFormEmail(e.target.value)}
          />
          <FormControl fullWidth margin="dense">
            <InputLabel>Role</InputLabel>
            <Select
              value={formRole}
              label="Role"
              onChange={(e) => setFormRole(e.target.value as UserRole)}
            >
              <MenuItem value="EDITOR">Editor</MenuItem>
              <MenuItem value="FANZINE_ADMIN">Fanzine Admin</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setInviteDialogOpen(false); resetForm(); }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleInviteSubmit}
            disabled={!formEmail.trim() || inviteMutation.isPending}
          >
            Send Invitation
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Role Dialog */}
      <Dialog
        open={editDialogOpen}
        onClose={() => { setEditDialogOpen(false); setSelectedUser(null); }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Change User Role</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Changing role for: {selectedUser?.email}
          </Typography>
          <FormControl fullWidth margin="dense">
            <InputLabel>Role</InputLabel>
            <Select
              value={formRole}
              label="Role"
              onChange={(e) => setFormRole(e.target.value as UserRole)}
            >
              <MenuItem value="EDITOR">Editor</MenuItem>
              <MenuItem value="FANZINE_ADMIN">Fanzine Admin</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setEditDialogOpen(false); setSelectedUser(null); }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleUpdateSubmit}
            disabled={updateMutation.isPending}
          >
            Update Role
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete User</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{selectedUser?.email}"? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => selectedUser && deleteMutation.mutate(selectedUser.id)}
            disabled={deleteMutation.isPending}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Invitation URL Snackbar */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={15000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity="success"
          sx={{ width: '100%' }}
          action={
            <IconButton
              size="small"
              color="inherit"
              onClick={handleCopyInvitationUrl}
            >
              <CopyIcon fontSize="small" />
            </IconButton>
          }
        >
          Invitation URL: {invitationUrl}
        </Alert>
      </Snackbar>
    </Box>
  );
}
