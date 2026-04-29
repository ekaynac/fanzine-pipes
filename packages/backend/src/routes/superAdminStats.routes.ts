import { Router, type Response, type NextFunction } from 'express';
import db from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import type { AuthenticatedRequest } from '../types/index.js';
import type { RowDataPacket } from 'mysql2';

const router = Router();

interface GlobalStats {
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

interface TenantStats {
  id: number;
  name: string;
  slug: string;
  userCount: number;
  issueCount: number;
  submissionCount: number;
  reviewCount: number;
  activeIssueTitle: string | null;
  lastActivityAt: Date | null;
}

interface RecentActivity {
  id: number;
  type: 'submission' | 'review' | 'issue' | 'user';
  title: string;
  tenantName: string;
  createdAt: Date;
  metadata?: Record<string, any>;
}

// GET /api/super-admin/stats/global - Get global statistics across all tenants
router.get(
  '/global',
  authenticate,
  authorize('SUPER_ADMIN'),
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const [globalStats] = await db.execute<RowDataPacket[]>(`
        SELECT
          (SELECT COUNT(*) FROM tenants) as totalTenants,
          (SELECT COUNT(*) FROM users WHERE role != 'SUPER_ADMIN') as totalUsers,
          (SELECT COUNT(*) FROM issues) as totalIssues,
          (SELECT COUNT(*) FROM submissions) as totalSubmissions,
          (SELECT COUNT(*) FROM reviews) as totalReviews,
          (SELECT COUNT(*) FROM issues WHERE status = 'ACTIVE') as activeIssues,
          (SELECT COUNT(*) FROM submissions WHERE status = 'DRAFT') as draftSubmissions,
          (SELECT COUNT(*) FROM submissions WHERE status = 'IN_REVIEW') as inReviewSubmissions,
          (SELECT COUNT(*) FROM submissions WHERE status = 'ACCEPTED') as acceptedSubmissions
      `);

      const stats = globalStats[0] as GlobalStats;

      res.json({ success: true, data: stats });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/super-admin/stats/tenants - Get statistics per tenant
router.get(
  '/tenants',
  authenticate,
  authorize('SUPER_ADMIN'),
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const [tenantStats] = await db.execute<RowDataPacket[]>(`
        SELECT
          t.id,
          t.name,
          t.slug,
          COUNT(DISTINCT u.id) as userCount,
          COUNT(DISTINCT i.id) as issueCount,
          COUNT(DISTINCT s.id) as submissionCount,
          COUNT(DISTINCT r.id) as reviewCount,
          (SELECT title FROM issues WHERE tenant_id = t.id AND status = 'ACTIVE' LIMIT 1) as activeIssueTitle,
          GREATEST(
            COALESCE(MAX(u.created_at), '1970-01-01'),
            COALESCE(MAX(i.created_at), '1970-01-01'),
            COALESCE(MAX(s.created_at), '1970-01-01'),
            COALESCE(MAX(r.created_at), '1970-01-01')
          ) as lastActivityAt
        FROM tenants t
        LEFT JOIN users u ON u.tenant_id = t.id
        LEFT JOIN issues i ON i.tenant_id = t.id
        LEFT JOIN submissions s ON s.tenant_id = t.id
        LEFT JOIN reviews r ON r.user_id = u.id
        GROUP BY t.id
        ORDER BY lastActivityAt DESC
      `);

      res.json({ success: true, data: tenantStats as TenantStats[] });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/super-admin/stats/recent-activity - Get recent activity across all tenants
router.get(
  '/recent-activity',
  authenticate,
  authorize('SUPER_ADMIN'),
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Get recent submissions
      const [recentSubmissions] = await db.execute<RowDataPacket[]>(`
        SELECT
          s.id,
          'submission' as type,
          s.title,
          t.name as tenantName,
          s.created_at as createdAt,
          JSON_OBJECT('author', s.author_name, 'status', s.status) as metadata
        FROM submissions s
        JOIN tenants t ON t.id = s.tenant_id
        ORDER BY s.created_at DESC
        LIMIT 10
      `);

      // Get recent issues
      const [recentIssues] = await db.execute<RowDataPacket[]>(`
        SELECT
          i.id,
          'issue' as type,
          i.title,
          t.name as tenantName,
          i.created_at as createdAt,
          JSON_OBJECT('status', i.status) as metadata
        FROM issues i
        JOIN tenants t ON t.id = i.tenant_id
        ORDER BY i.created_at DESC
        LIMIT 10
      `);

      // Get recent users
      const [recentUsers] = await db.execute<RowDataPacket[]>(`
        SELECT
          u.id,
          'user' as type,
          u.email as title,
          t.name as tenantName,
          u.created_at as createdAt,
          JSON_OBJECT('role', u.role) as metadata
        FROM users u
        JOIN tenants t ON t.id = u.tenant_id
        WHERE u.role != 'SUPER_ADMIN'
        ORDER BY u.created_at DESC
        LIMIT 10
      `);

      // Combine and sort all activities
      interface ActivityRow extends RowDataPacket {
        id: number;
        type: string;
        title: string;
        tenantName: string;
        createdAt: Date;
        metadata: string | Record<string, unknown>;
      }

      const allActivities = [
        ...(recentSubmissions as ActivityRow[]).map(row => ({
          id: row.id,
          type: row.type,
          title: row.title,
          tenantName: row.tenantName,
          createdAt: row.createdAt,
          metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata
        })),
        ...(recentIssues as ActivityRow[]).map(row => ({
          id: row.id,
          type: row.type,
          title: row.title,
          tenantName: row.tenantName,
          createdAt: row.createdAt,
          metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata
        })),
        ...(recentUsers as ActivityRow[]).map(row => ({
          id: row.id,
          type: row.type,
          title: row.title,
          tenantName: row.tenantName,
          createdAt: row.createdAt,
          metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata
        })),
      ]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 20);

      res.json({ success: true, data: allActivities as RecentActivity[] });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
