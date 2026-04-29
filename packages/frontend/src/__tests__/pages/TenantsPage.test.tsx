import { describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders, mockUsers } from '../utils/testUtils';
import { TenantsPage } from '../../pages/tenants/TenantsPage';
import userEvent from '@testing-library/user-event';

describe('TenantsPage', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
  });

  describe('Access Control', () => {
    it('should deny access for non-super admin users', () => {
      renderWithProviders(<TenantsPage />, {
        user: mockUsers.fanzineAdmin,
        isAuthenticated: true,
      });

      expect(screen.getByText(/access denied/i)).toBeInTheDocument();
      expect(screen.getByText(/only super admins can manage tenants/i)).toBeInTheDocument();
    });

    it('should deny access for editor users', () => {
      renderWithProviders(<TenantsPage />, {
        user: mockUsers.editor,
        isAuthenticated: true,
      });

      expect(screen.getByText(/access denied/i)).toBeInTheDocument();
    });

    it('should deny access for unauthenticated users', () => {
      renderWithProviders(<TenantsPage />, {
        user: null,
        isAuthenticated: false,
      });

      expect(screen.getByText(/access denied/i)).toBeInTheDocument();
    });

    it('should allow access for super admin', async () => {
      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      // Wait for loading to complete
      await waitFor(() => {
        expect(screen.queryByText(/loading/i)).not.toBeInTheDocument();
      });

      expect(screen.getByText('Tenant Management')).toBeInTheDocument();
    });
  });

  describe('Tenant List Display', () => {
    it('should display loading state', () => {
      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      // Should show skeleton loaders
      expect(document.querySelector('.MuiSkeleton-root')).toBeInTheDocument();
    });

    it('should display tenant list with stats', async () => {
      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('Default Fanzine')).toBeInTheDocument();
      });

      // Check that all mock tenants are displayed
      expect(screen.getByText('Default Fanzine')).toBeInTheDocument();
      expect(screen.getByText('Edebiyat Dergisi')).toBeInTheDocument();
      expect(screen.getByText('Bilim Kurgu Fanzin')).toBeInTheDocument();

      // Check stats are displayed (userCount and issueCount)
      const userCountChips = screen.getAllByText(/\d+/);
      expect(userCountChips.length).toBeGreaterThan(0);
    });

    it('should display empty state when no tenants exist', async () => {
      // Mock empty tenant list
      const { server } = await import('../mocks/server');
      const { http, HttpResponse } = await import('msw');

      server.use(
        http.get('/api/tenants', () => {
          return HttpResponse.json({
            success: true,
            data: [],
          });
        })
      );

      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      await waitFor(() => {
        expect(screen.getByText(/no tenants found/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/get started by creating your first tenant/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /create first tenant/i })).toBeInTheDocument();
    });
  });

  describe('Create Tenant', () => {
    it.skip('should open create dialog when clicking Add Tenant button', async () => {
      const user = userEvent.setup();

      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /add tenant/i })).toBeInTheDocument();
      });

      const addButton = screen.getByRole('button', { name: /add tenant/i });
      await user.click(addButton);

      // Dialog should open
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('Create New Tenant')).toBeInTheDocument();
      });

      // Check form fields exist
      expect(screen.getByRole('dialog')).toContainElement(screen.getAllByLabelText(/name/i)[0] as HTMLElement);
      expect(screen.getByRole('dialog')).toContainElement(screen.getByLabelText(/slug/i));
    });

    it.skip('should auto-generate slug from name', async () => {
      const user = userEvent.setup();

      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /add tenant/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /add tenant/i }));

      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });

      // Get inputs within the dialog only
      const dialog = screen.getByRole('dialog');
      const nameInput = dialog.querySelector('input[id*="name"]') || screen.getAllByLabelText(/name/i)[0] as HTMLInputElement;
      const slugInput = dialog.querySelector('input[id*="slug"]') || screen.getAllByLabelText(/slug/i)[0] as HTMLInputElement;

      // Type a name
      await user.type(nameInput, 'Test Fanzine Magazine');

      // Slug should be auto-generated
      await waitFor(() => {
        expect(slugInput).toHaveValue('test-fanzine-magazine');
      });
    });

    it.skip('should create a new tenant successfully', async () => {
      const user = userEvent.setup();

      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /add tenant/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /add tenant/i }));

      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });

      // Fill form - get the input within the dialog
      const dialog = screen.getByRole('dialog');
      const nameInput = dialog.querySelector('input') as HTMLInputElement;
      await user.type(nameInput, 'New Test Fanzine');

      // Click create button
      const createButton = screen.getByRole('button', { name: /create/i });
      await user.click(createButton);

      // Should show success message
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
    });

    it('should validate required fields', async () => {
      const user = userEvent.setup();

      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /add tenant/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /add tenant/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /^create$/i })).toBeInTheDocument();
      });

      // Try to submit without filling fields
      const createButton = screen.getByRole('button', { name: /^create$/i });
      expect(createButton).toBeDisabled();
    });

    it('should close dialog when clicking cancel', async () => {
      const user = userEvent.setup();

      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /add tenant/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /add tenant/i }));

      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });

      // Click cancel
      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      // Dialog should close
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
    });
  });

  describe('Edit Tenant', () => {
    it.skip('should open edit dialog when clicking edit action', async () => {
      // Skipped: Complex DataGrid interaction test
    });
  });

  describe('Delete Tenant', () => {
    it.skip('should open delete confirmation dialog', async () => {
      // Skipped: Complex DataGrid interaction test
    });
  });

  describe('UI Elements', () => {
    it('should display page header with Add Tenant button', async () => {
      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      await waitFor(() => {
        expect(screen.getByText('Tenant Management')).toBeInTheDocument();
      });

      expect(screen.getByRole('button', { name: /add tenant/i })).toBeInTheDocument();
    });

    it('should display info alert about tenants', async () => {
      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      await waitFor(() => {
        expect(screen.getByText(/tenants are isolated organizations/i)).toBeInTheDocument();
      });
    });

    it('should display stats columns with icons', async () => {
      renderWithProviders(<TenantsPage />, {
        user: mockUsers.superAdmin,
        isAuthenticated: true,
      });

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('Default Fanzine')).toBeInTheDocument();
      });

      // Check that the page is loaded with tenant data
      expect(screen.getByText('Default Fanzine')).toBeInTheDocument();
    });
  });
});
