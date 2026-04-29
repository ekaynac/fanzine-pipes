import { Router, type Response, type NextFunction } from 'express';
import db from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { getTenantScope, isSuperAdmin, allowSuperAdminWithTenant, getTenantScopeForSuperAdmin } from '../middleware/tenantIsolation.js';
import type { AuthenticatedRequest } from '../types/index.js';
import type { RowDataPacket } from 'mysql2';

const router = Router();

interface StatsRow extends RowDataPacket {
  count: number;
}

interface TenantStatsRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
  user_count: number;
  issue_count: number;
  submission_count: number;
  review_count: number;
  active_issues: number;
}

interface RecentActivityRow extends RowDataPacket {
  id: number;
  type: string;
  title: string;
  tenant_id: number;
  tenant_name: string;
  created_at: Date;
  status?: string;
  author_name?: string;
}

// GET /api/stats/dashboard - Get dashboard statistics (tenant-specific or super admin overview)
router.get(
  '/dashboard',
  authenticate,
  allowSuperAdminWithTenant,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Super admin without tenant context gets redirected to system stats
      if (isSuperAdmin(req) && !getTenantScopeForSuperAdmin(req)) {
        // Return a simplified response for super admin
        // They should use /stats/system for comprehensive stats
        const [totalTenants] = await db.execute<StatsRow[]>(
          'SELECT COUNT(*) as count FROM tenants'
        );
        const [totalUsers] = await db.execute<StatsRow[]>(
          'SELECT COUNT(*) as count FROM users'
        );
        const [totalIssues] = await db.execute<StatsRow[]>(
          'SELECT COUNT(*) as count FROM issues'
        );
        const [totalSubmissions] = await db.execute<StatsRow[]>(
          'SELECT COUNT(*) as count FROM submissions'
        );

        res.json({
          success: true,
          data: {
            activeIssues: 0,
            totalSubmissions: totalSubmissions[0]?.count || 0,
            pendingReviews: 0,
            acceptedSubmissions: 0,
            recentSubmissions: [],
            // Additional super admin stats
            systemOverview: {
              totalTenants: totalTenants[0]?.count || 0,
              totalUsers: totalUsers[0]?.count || 0,
              totalIssues: totalIssues[0]?.count || 0,
              totalSubmissions: totalSubmissions[0]?.count || 0,
            },
          },
        });
        return;
      }

      const tenantId = getTenantScopeForSuperAdmin(req) || getTenantScope(req);

      // Get active issues count
      const [activeIssuesResult] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM issues WHERE tenant_id = ? AND status = 'ACTIVE'",
        [tenantId]
      );

      // Get total submissions count
      const [totalSubmissionsResult] = await db.execute<StatsRow[]>(
        'SELECT COUNT(*) as count FROM submissions WHERE tenant_id = ?',
        [tenantId]
      );

      // Get pending reviews count (submissions in IN_REVIEW status)
      const [pendingReviewsResult] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM submissions WHERE tenant_id = ? AND status = 'IN_REVIEW'",
        [tenantId]
      );

      // Get accepted submissions count
      const [acceptedResult] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM submissions WHERE tenant_id = ? AND status = 'ACCEPTED'",
        [tenantId]
      );

      // Get recent submissions
      const [recentSubmissions] = await db.execute<RowDataPacket[]>(
        `SELECT s.id, s.title, s.author_name, s.status, s.created_at, i.title as issue_title
         FROM submissions s
         JOIN issues i ON i.id = s.issue_id
         WHERE s.tenant_id = ?
         ORDER BY s.created_at DESC
         LIMIT 5`,
        [tenantId]
      );

      // Hide author names from editors (blind review)
      const isEditor = req.user?.role === 'EDITOR';

      res.json({
        success: true,
        data: {
          activeIssues: activeIssuesResult[0]?.count || 0,
          totalSubmissions: totalSubmissionsResult[0]?.count || 0,
          pendingReviews: pendingReviewsResult[0]?.count || 0,
          acceptedSubmissions: acceptedResult[0]?.count || 0,
          recentSubmissions: recentSubmissions.map((s) => ({
            id: s.id,
            title: s.title,
            authorName: isEditor ? 'Anonymous' : s.author_name,
            status: s.status,
            createdAt: s.created_at,
            issueTitle: s.issue_title,
          })),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/stats/system - Get system-wide statistics (Super Admin only)
router.get(
  '/system',
  authenticate,
  authorize('SUPER_ADMIN'),
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Total counts across all tenants
      const [totalTenants] = await db.execute<StatsRow[]>(
        'SELECT COUNT(*) as count FROM tenants'
      );
      const [totalUsers] = await db.execute<StatsRow[]>(
        'SELECT COUNT(*) as count FROM users'
      );
      const [totalIssues] = await db.execute<StatsRow[]>(
        'SELECT COUNT(*) as count FROM issues'
      );
      const [totalSubmissions] = await db.execute<StatsRow[]>(
        'SELECT COUNT(*) as count FROM submissions'
      );
      const [totalReviews] = await db.execute<StatsRow[]>(
        'SELECT COUNT(*) as count FROM reviews'
      );

      // Active issues count
      const [activeIssues] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM issues WHERE status = 'ACTIVE'"
      );

      // Submissions by status
      const [draftSubmissions] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM submissions WHERE status = 'DRAFT'"
      );
      const [inReviewSubmissions] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM submissions WHERE status = 'IN_REVIEW'"
      );
      const [acceptedSubmissions] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM submissions WHERE status = 'ACCEPTED'"
      );
      const [rejectedSubmissions] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM submissions WHERE status = 'REJECTED'"
      );

      // Per-tenant breakdown
      const [tenantStats] = await db.execute<TenantStatsRow[]>(`
        SELECT
          t.id,
          t.name,
          t.slug,
          COUNT(DISTINCT u.id) as user_count,
          COUNT(DISTINCT i.id) as issue_count,
          COUNT(DISTINCT s.id) as submission_count,
          COUNT(DISTINCT r.id) as review_count,
          SUM(CASE WHEN i.status = 'ACTIVE' THEN 1 ELSE 0 END) as active_issues
        FROM tenants t
        LEFT JOIN users u ON u.tenant_id = t.id
        LEFT JOIN issues i ON i.tenant_id = t.id
        LEFT JOIN submissions s ON s.tenant_id = t.id
        LEFT JOIN reviews r ON r.submission_id = s.id
        GROUP BY t.id, t.name, t.slug
        ORDER BY t.name ASC
      `);

      // Recent activity across all tenants (last 10 items)
      const [recentActivity] = await db.execute<RecentActivityRow[]>(`
        (SELECT
          s.id,
          'submission' as type,
          s.title,
          s.tenant_id,
          t.name as tenant_name,
          s.created_at,
          s.status,
          s.author_name
        FROM submissions s
        JOIN tenants t ON t.id = s.tenant_id
        ORDER BY s.created_at DESC
        LIMIT 5)
        UNION ALL
        (SELECT
          i.id,
          'issue' as type,
          i.title,
          i.tenant_id,
          t.name as tenant_name,
          i.created_at,
          i.status,
          NULL as author_name
        FROM issues i
        JOIN tenants t ON t.id = i.tenant_id
        ORDER BY i.created_at DESC
        LIMIT 5)
        ORDER BY created_at DESC
        LIMIT 10
      `);

      // Users by role
      const [superAdmins] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM users WHERE role = 'SUPER_ADMIN'"
      );
      const [fanzineAdmins] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM users WHERE role = 'FANZINE_ADMIN'"
      );
      const [editors] = await db.execute<StatsRow[]>(
        "SELECT COUNT(*) as count FROM users WHERE role = 'EDITOR'"
      );

      // Pending invitations
      const [pendingInvitations] = await db.execute<StatsRow[]>(
        'SELECT COUNT(*) as count FROM users WHERE invitation_token IS NOT NULL AND invitation_accepted_at IS NULL'
      );

      res.json({
        success: true,
        data: {
          totals: {
            tenants: totalTenants[0]?.count || 0,
            users: totalUsers[0]?.count || 0,
            issues: totalIssues[0]?.count || 0,
            activeIssues: activeIssues[0]?.count || 0,
            submissions: totalSubmissions[0]?.count || 0,
            reviews: totalReviews[0]?.count || 0,
          },
          submissionsByStatus: {
            draft: draftSubmissions[0]?.count || 0,
            inReview: inReviewSubmissions[0]?.count || 0,
            accepted: acceptedSubmissions[0]?.count || 0,
            rejected: rejectedSubmissions[0]?.count || 0,
          },
          usersByRole: {
            superAdmins: superAdmins[0]?.count || 0,
            fanzineAdmins: fanzineAdmins[0]?.count || 0,
            editors: editors[0]?.count || 0,
            pendingInvitations: pendingInvitations[0]?.count || 0,
          },
          tenantBreakdown: tenantStats.map((t) => ({
            id: t.id,
            name: t.name,
            slug: t.slug,
            userCount: t.user_count,
            issueCount: t.issue_count,
            activeIssues: t.active_issues,
            submissionCount: t.submission_count,
            reviewCount: t.review_count,
          })),
          recentActivity: recentActivity.map((a) => ({
            id: a.id,
            type: a.type,
            title: a.title,
            tenantId: a.tenant_id,
            tenantName: a.tenant_name,
            createdAt: a.created_at,
            status: a.status,
            authorName: a.author_name,
          })),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/stats/health - Get system health metrics (Super Admin only)
router.get(
  '/health',
  authenticate,
  authorize('SUPER_ADMIN'),
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Database connectivity check
      const dbStart = Date.now();
      await db.execute('SELECT 1');
      const dbLatency = Date.now() - dbStart;

      // Get database size info
      const [dbSize] = await db.execute<RowDataPacket[]>(`
        SELECT
          table_schema as db_name,
          ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) as size_mb
        FROM information_schema.tables
        WHERE table_schema = DATABASE()
        GROUP BY table_schema
      `);

      // Get table row counts
      const [tableCounts] = await db.execute<RowDataPacket[]>(`
        SELECT
          table_name,
          table_rows
        FROM information_schema.tables
        WHERE table_schema = DATABASE()
        ORDER BY table_rows DESC
      `);

      // Recent errors (submissions without reviews for more than 7 days in IN_REVIEW status)
      const [staleSubmissions] = await db.execute<StatsRow[]>(`
        SELECT COUNT(*) as count
        FROM submissions s
        LEFT JOIN reviews r ON r.submission_id = s.id
        WHERE s.status = 'IN_REVIEW'
          AND s.created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
          AND r.id IS NULL
      `);

      // Tenants without active issues
      const [tenantsWithoutActiveIssues] = await db.execute<StatsRow[]>(`
        SELECT COUNT(DISTINCT t.id) as count
        FROM tenants t
        LEFT JOIN issues i ON i.tenant_id = t.id AND i.status = 'ACTIVE'
        WHERE i.id IS NULL
      `);

      res.json({
        success: true,
        data: {
          database: {
            status: 'healthy',
            latencyMs: dbLatency,
            sizeMb: dbSize[0]?.size_mb || 0,
          },
          tableCounts: tableCounts.map((t) => ({
            table: t.table_name,
            rows: t.table_rows,
          })),
          warnings: {
            staleSubmissions: staleSubmissions[0]?.count || 0,
            tenantsWithoutActiveIssues: tenantsWithoutActiveIssues[0]?.count || 0,
          },
          serverTime: new Date().toISOString(),
          uptime: process.uptime(),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
