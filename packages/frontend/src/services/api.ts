import axios, { type AxiosError, type AxiosInstance } from 'axios';
import type {
  ApiResponse,
  LoginDto,
  LoginResponse,
  AcceptInvitationDto,
  Issue,
  Submission,
  Review,
  PaginatedResponse,
  CreateIssueDto,
  UpdateIssueDto,
  CreateSubmissionDto,
  UpdateSubmissionDto,
  CreateReviewDto,
  UpdateReviewDto,
} from '@mevzular/shared';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    const message = error.response?.data?.error || error.message || 'An error occurred';
    return Promise.reject(new Error(message));
  }
);

// Auth API
export interface InvitationInfo {
  email: string;
  role: 'FANZINE_ADMIN' | 'EDITOR';
  tenantName: string;
  tenantSlug: string;
}

export const authApi = {
  login: async (data: LoginDto): Promise<LoginResponse> => {
    const response = await api.post<ApiResponse<LoginResponse>>('/auth/login', data);
    return response.data.data!;
  },

  acceptInvitation: async (data: AcceptInvitationDto): Promise<LoginResponse> => {
    const response = await api.post<ApiResponse<LoginResponse>>('/auth/accept-invitation', data);
    return response.data.data!;
  },

  validateInvitation: async (token: string): Promise<InvitationInfo> => {
    const response = await api.get<ApiResponse<InvitationInfo>>('/auth/validate-invitation', {
      params: { token },
    });
    return response.data.data!;
  },
};

// Issue API
export const issueApi = {
  list: async (page = 1, pageSize = 20): Promise<PaginatedResponse<Issue & { submissionCount?: number }>> => {
    const response = await api.get<ApiResponse<PaginatedResponse<Issue & { submissionCount?: number }>>>('/issues', {
      params: { page, pageSize },
    });
    return response.data.data!;
  },

  getActive: async (): Promise<(Issue & { submissionCount?: number }) | null> => {
    const response = await api.get<ApiResponse<(Issue & { submissionCount?: number }) | null>>('/issues/active');
    return response.data.data ?? null;
  },

  get: async (id: number): Promise<Issue & { submissionCount?: number }> => {
    const response = await api.get<ApiResponse<Issue & { submissionCount?: number }>>(`/issues/${id}`);
    return response.data.data!;
  },

  create: async (data: CreateIssueDto): Promise<Issue> => {
    const response = await api.post<ApiResponse<Issue>>('/issues', data);
    return response.data.data!;
  },

  update: async (id: number, data: UpdateIssueDto): Promise<Issue> => {
    const response = await api.put<ApiResponse<Issue>>(`/issues/${id}`, data);
    return response.data.data!;
  },

  activate: async (id: number, tenantId?: number): Promise<Issue> => {
    const response = await api.post<ApiResponse<Issue>>(
      `/issues/${id}/activate`,
      {},
      { params: tenantId ? { tenantId } : {} }
    );
    return response.data.data!;
  },

  close: async (id: number, tenantId?: number): Promise<Issue> => {
    const response = await api.post<ApiResponse<Issue>>(
      `/issues/${id}/close`,
      {},
      { params: tenantId ? { tenantId } : {} }
    );
    return response.data.data!;
  },

  delete: async (id: number, tenantId?: number): Promise<void> => {
    await api.delete(`/issues/${id}`, { params: tenantId ? { tenantId } : {} });
  },
};

// Submission API
export const submissionApi = {
  list: async (
    page = 1,
    pageSize = 20,
    issueId?: number,
    status?: string
  ): Promise<PaginatedResponse<Submission & { reviewCount?: number; averageRating?: number | null }>> => {
    const response = await api.get<
      ApiResponse<PaginatedResponse<Submission & { reviewCount?: number; averageRating?: number | null }>>
    >('/submissions', {
      params: { page, pageSize, issueId, status },
    });
    return response.data.data!;
  },

  get: async (id: number): Promise<Submission & { reviewCount?: number; averageRating?: number | null }> => {
    const response = await api.get<
      ApiResponse<Submission & { reviewCount?: number; averageRating?: number | null }>
    >(`/submissions/${id}`);
    return response.data.data!;
  },

  getFileUrl: async (id: number): Promise<string> => {
    const response = await api.get<ApiResponse<{ url: string }>>(`/submissions/${id}/file-url`);
    return response.data.data!.url;
  },

  create: async (data: CreateSubmissionDto): Promise<Submission> => {
    const response = await api.post<ApiResponse<Submission>>('/submissions', data);
    return response.data.data!;
  },

  upload: async (file: File, data: { issueId: number; title: string; authorName: string }): Promise<Submission> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('issueId', String(data.issueId));
    formData.append('title', data.title);
    formData.append('authorName', data.authorName);

    const response = await api.post<ApiResponse<Submission>>('/submissions/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data!;
  },

  batchUpload: async (files: File[], issueId: number): Promise<{
    message: string;
    results: Array<{ filename: string; success: boolean; submission?: Submission; error?: string }>;
  }> => {
    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    formData.append('issueId', String(issueId));

    const response = await api.post<ApiResponse<Array<{ filename: string; success: boolean; submission?: Submission; error?: string }>> & { message: string }>(
      '/submissions/batch-upload',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return { message: response.data.message || '', results: response.data.data! };
  },

  update: async (id: number, data: UpdateSubmissionDto): Promise<Submission> => {
    const response = await api.put<ApiResponse<Submission>>(`/submissions/${id}`, data);
    return response.data.data!;
  },

  submitForReview: async (id: number): Promise<Submission> => {
    const response = await api.post<ApiResponse<Submission>>(`/submissions/${id}/submit-for-review`);
    return response.data.data!;
  },

  decide: async (id: number, decision: 'PRINT' | 'WEBSITE' | 'REJECT'): Promise<Submission> => {
    const response = await api.post<ApiResponse<Submission>>(`/submissions/${id}/decide`, { decision });
    return response.data.data!;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/submissions/${id}`);
  },
};

// Review API
export const reviewApi = {
  list: async (submissionId: number): Promise<Review[]> => {
    const response = await api.get<ApiResponse<Review[]>>('/reviews', {
      params: { submissionId },
    });
    return response.data.data!;
  },

  getMy: async (submissionId: number): Promise<Review | null> => {
    const response = await api.get<ApiResponse<Review | null>>('/reviews/my', {
      params: { submissionId },
    });
    return response.data.data ?? null;
  },

  getStats: async (submissionId: number) => {
    const response = await api.get<
      ApiResponse<{
        submissionId: number;
        totalReviews: number;
        averageRating: number;
        ratings: { 1: number; 2: number; 3: number; 4: number; 5: number };
      }>
    >(`/reviews/stats/${submissionId}`);
    return response.data.data!;
  },

  create: async (data: CreateReviewDto): Promise<Review> => {
    const response = await api.post<ApiResponse<Review>>('/reviews', data);
    return response.data.data!;
  },

  update: async (id: number, data: UpdateReviewDto): Promise<Review> => {
    const response = await api.put<ApiResponse<Review>>(`/reviews/${id}`, data);
    return response.data.data!;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/reviews/${id}`);
  },
};

// Stats API
export interface DashboardStats {
  activeIssues: number;
  totalSubmissions: number;
  pendingReviews: number;
  acceptedSubmissions: number;
  recentSubmissions: Array<{
    id: number;
    title: string;
    authorName: string;
    status: string;
    createdAt: string;
    issueTitle: string;
  }>;
  systemOverview?: {
    totalTenants: number;
    totalUsers: number;
    totalIssues: number;
    totalSubmissions: number;
  };
}

export interface SystemStats {
  totals: {
    tenants: number;
    users: number;
    issues: number;
    activeIssues: number;
    submissions: number;
    reviews: number;
  };
  submissionsByStatus: {
    draft: number;
    inReview: number;
    accepted: number;
    rejected: number;
  };
  usersByRole: {
    superAdmins: number;
    fanzineAdmins: number;
    editors: number;
    pendingInvitations: number;
  };
  tenantBreakdown: Array<{
    id: number;
    name: string;
    slug: string;
    userCount: number;
    issueCount: number;
    activeIssues: number;
    submissionCount: number;
    reviewCount: number;
  }>;
  recentActivity: Array<{
    id: number;
    type: 'submission' | 'issue';
    title: string;
    tenantId: number;
    tenantName: string;
    createdAt: string;
    status: string;
    authorName?: string;
  }>;
}

export interface SystemHealth {
  database: {
    status: string;
    latencyMs: number;
    sizeMb: number;
  };
  tableCounts: Array<{
    table: string;
    rows: number;
  }>;
  warnings: {
    staleSubmissions: number;
    tenantsWithoutActiveIssues: number;
  };
  serverTime: string;
  uptime: number;
}

export const statsApi = {
  getDashboard: async (): Promise<DashboardStats> => {
    const response = await api.get<ApiResponse<DashboardStats>>('/stats/dashboard');
    return response.data.data!;
  },

  getSystemStats: async (): Promise<SystemStats> => {
    const response = await api.get<ApiResponse<SystemStats>>('/stats/system');
    return response.data.data!;
  },

  getSystemHealth: async (): Promise<SystemHealth> => {
    const response = await api.get<ApiResponse<SystemHealth>>('/stats/health');
    return response.data.data!;
  },
};

// User API
export interface UserWithStatus {
  id: number;
  tenantId: number;
  email: string;
  role: 'SUPER_ADMIN' | 'FANZINE_ADMIN' | 'EDITOR';
  invitationToken: string | null;
  invitationAcceptedAt: string | null;
  createdAt: string;
  invitationPending: boolean;
}

export const userApi = {
  list: async (): Promise<UserWithStatus[]> => {
    const response = await api.get<ApiResponse<UserWithStatus[]>>('/users');
    return response.data.data!;
  },

  get: async (id: number): Promise<UserWithStatus> => {
    const response = await api.get<ApiResponse<UserWithStatus>>(`/users/${id}`);
    return response.data.data!;
  },

  invite: async (data: { email: string; role: 'FANZINE_ADMIN' | 'EDITOR' }): Promise<{ user: UserWithStatus; invitationUrl: string }> => {
    const response = await api.post<ApiResponse<UserWithStatus> & { invitationUrl: string }>('/users/invite', data);
    return { user: response.data.data!, invitationUrl: response.data.invitationUrl };
  },

  resendInvitation: async (id: number): Promise<{ invitationUrl: string }> => {
    const response = await api.post<ApiResponse<{ invitationUrl: string }>>(`/users/${id}/resend-invitation`);
    return { invitationUrl: response.data.data?.invitationUrl || '' };
  },

  update: async (id: number, data: { role?: 'FANZINE_ADMIN' | 'EDITOR' }): Promise<UserWithStatus> => {
    const response = await api.put<ApiResponse<UserWithStatus>>(`/users/${id}`, data);
    return response.data.data!;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/users/${id}`);
  },
};

// Tenant API (Super Admin only)
export interface TenantWithStats {
  id: number;
  name: string;
  slug: string;
  createdAt: string;
  userCount: number;
  issueCount: number;
}

export const tenantApi = {
  list: async (): Promise<TenantWithStats[]> => {
    const response = await api.get<ApiResponse<TenantWithStats[]>>('/tenants');
    return response.data.data!;
  },

  get: async (id: number): Promise<TenantWithStats> => {
    const response = await api.get<ApiResponse<TenantWithStats>>(`/tenants/${id}`);
    return response.data.data!;
  },

  create: async (data: { name: string; slug: string }): Promise<TenantWithStats> => {
    const response = await api.post<ApiResponse<TenantWithStats>>('/tenants', data);
    return response.data.data!;
  },

  update: async (id: number, data: { name?: string; slug?: string }): Promise<TenantWithStats> => {
    const response = await api.put<ApiResponse<TenantWithStats>>(`/tenants/${id}`, data);
    return response.data.data!;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/tenants/${id}`);
  },
};

// Super Admin Stats API
export interface GlobalStats {
  totalTenants: number;
  totalUsers: number;
  totalIssues: number;
  totalSubmissions: number;
  totalReviews: number;
  activeIssues: number;
  draftSubmissions: number;
  inReviewSubmissions: number;
  acceptedSubmissions: number;
}

export interface TenantStats {
  id: number;
  name: string;
  slug: string;
  userCount: number;
  issueCount: number;
  submissionCount: number;
  reviewCount: number;
  activeIssueTitle: string | null;
  lastActivityAt: string | null;
}

export interface RecentActivity {
  id: number;
  type: 'submission' | 'review' | 'issue' | 'user';
  title: string;
  tenantName: string;
  createdAt: string;
  metadata?: Record<string, any>;
}

export const superAdminStatsApi = {
  getGlobalStats: async (): Promise<GlobalStats> => {
    const response = await api.get<ApiResponse<GlobalStats>>('/super-admin/stats/global');
    return response.data.data!;
  },

  getTenantStats: async (): Promise<TenantStats[]> => {
    const response = await api.get<ApiResponse<TenantStats[]>>('/super-admin/stats/tenants');
    return response.data.data!;
  },

  getRecentActivity: async (): Promise<RecentActivity[]> => {
    const response = await api.get<ApiResponse<RecentActivity[]>>('/super-admin/stats/recent-activity');
    return response.data.data!;
  },
};

export default api;
