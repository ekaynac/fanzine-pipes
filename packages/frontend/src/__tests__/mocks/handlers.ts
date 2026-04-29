import { http, HttpResponse } from 'msw';
import type { TenantWithStats } from '../../services/api';
import type { LoginResponse, User } from '@mevzular/shared';

const API_URL = '/api';

// Mock data
export const mockTenants: TenantWithStats[] = [
  {
    id: 1,
    name: 'Default Fanzine',
    slug: 'default',
    createdAt: new Date('2024-01-01').toISOString(),
    userCount: 5,
    issueCount: 2,
  },
  {
    id: 2,
    name: 'Edebiyat Dergisi',
    slug: 'edebiyat-dergisi',
    createdAt: new Date('2024-01-15').toISOString(),
    userCount: 3,
    issueCount: 1,
  },
  {
    id: 3,
    name: 'Bilim Kurgu Fanzin',
    slug: 'bilim-kurgu',
    createdAt: new Date('2024-02-01').toISOString(),
    userCount: 4,
    issueCount: 3,
  },
];

export const mockSuperAdmin: User = {
  id: 1,
  tenantId: 1,
  email: 'admin@mevzular.com',
  role: 'SUPER_ADMIN',
  invitationToken: null,
  invitationAcceptedAt: new Date('2024-01-01'),
  createdAt: new Date('2024-01-01'),
};

export const mockFanzineAdmin: User = {
  id: 2,
  tenantId: 1,
  email: 'admin@default.com',
  role: 'FANZINE_ADMIN',
  invitationToken: null,
  invitationAcceptedAt: new Date('2024-01-01'),
  createdAt: new Date('2024-01-01'),
};

export const mockEditor: User = {
  id: 3,
  tenantId: 1,
  email: 'editor@default.com',
  role: 'EDITOR',
  invitationToken: null,
  invitationAcceptedAt: new Date('2024-01-01'),
  createdAt: new Date('2024-01-01'),
};

export const handlers = [
  // Auth endpoints
  http.post(`${API_URL}/auth/login`, async ({ request }) => {
    const body = await request.json() as { email: string; password: string };

    // Mock super admin login
    if (body.email === 'admin@mevzular.com') {
      return HttpResponse.json({
        success: true,
        data: {
          token: 'mock-super-admin-token',
          user: mockSuperAdmin,
        } as LoginResponse,
      });
    }

    // Mock fanzine admin login
    if (body.email === 'admin@default.com') {
      return HttpResponse.json({
        success: true,
        data: {
          token: 'mock-admin-token',
          user: mockFanzineAdmin,
        } as LoginResponse,
      });
    }

    // Mock editor login
    if (body.email === 'editor@default.com') {
      return HttpResponse.json({
        success: true,
        data: {
          token: 'mock-editor-token',
          user: mockEditor,
        } as LoginResponse,
      });
    }

    return HttpResponse.json(
      { success: false, error: 'Invalid credentials' },
      { status: 401 }
    );
  }),

  // Tenant endpoints
  http.get(`${API_URL}/tenants`, () => {
    return HttpResponse.json({
      success: true,
      data: mockTenants,
    });
  }),

  http.get(`${API_URL}/tenants/:id`, ({ params }) => {
    const tenant = mockTenants.find((t) => t.id === Number(params.id));
    if (!tenant) {
      return HttpResponse.json(
        { success: false, error: 'Tenant not found' },
        { status: 404 }
      );
    }
    return HttpResponse.json({
      success: true,
      data: tenant,
    });
  }),

  http.post(`${API_URL}/tenants`, async ({ request }) => {
    const body = await request.json() as { name: string; slug: string };
    const newTenant: TenantWithStats = {
      id: mockTenants.length + 1,
      name: body.name,
      slug: body.slug,
      createdAt: new Date().toISOString(),
      userCount: 0,
      issueCount: 0,
    };
    mockTenants.push(newTenant);
    return HttpResponse.json({
      success: true,
      data: newTenant,
    }, { status: 201 });
  }),

  http.put(`${API_URL}/tenants/:id`, async ({ params, request }) => {
    const body = await request.json() as { name?: string; slug?: string };
    const tenantIndex = mockTenants.findIndex((t) => t.id === Number(params.id));

    if (tenantIndex === -1) {
      return HttpResponse.json(
        { success: false, error: 'Tenant not found' },
        { status: 404 }
      );
    }

    mockTenants[tenantIndex] = {
      ...mockTenants[tenantIndex]!,
      ...body,
    };

    return HttpResponse.json({
      success: true,
      data: mockTenants[tenantIndex],
    });
  }),

  http.delete(`${API_URL}/tenants/:id`, ({ params }) => {
    const tenantIndex = mockTenants.findIndex((t) => t.id === Number(params.id));

    if (tenantIndex === -1) {
      return HttpResponse.json(
        { success: false, error: 'Tenant not found' },
        { status: 404 }
      );
    }

    mockTenants.splice(tenantIndex, 1);

    return HttpResponse.json({
      success: true,
      message: 'Tenant deleted successfully',
    });
  }),
];
