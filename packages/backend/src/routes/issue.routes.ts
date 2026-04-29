import { Router, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import type { Issue, IssueStatus } from '@mevzular/shared';
import db from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validate, idParamSchema, validateParams, paginationSchema, validateQuery } from '../middleware/validation.js';
import { getTenantScope, isSuperAdmin, allowSuperAdminWithTenant, getTenantScopeForSuperAdmin } from '../middleware/tenantIsolation.js';
import type { AuthenticatedRequest } from '../types/index.js';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = Router();

// Validation schemas
const createIssueSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
});

const updateIssueSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'CLOSED']).optional(),
});

interface IssueRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  title: string;
  status: IssueStatus;
  cover_image_key: string | null;
  created_at: Date;
  submission_count?: number;
}

function mapRowToIssue(row: IssueRow): Issue & { submissionCount?: number } {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    title: row.title,
    status: row.status,
    coverImageKey: row.cover_image_key,
    createdAt: row.created_at,
    ...(row.submission_count !== undefined && { submissionCount: row.submission_count }),
  };
}

// GET /api/issues - List all issues for tenant (Super Admin can list all or filter by tenantId)
router.get(
  '/',
  authenticate,
  allowSuperAdminWithTenant,
  validateQuery(paginationSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const pageNum = parseInt(String(page), 10) || 1;
      const pageSizeNum = parseInt(String(pageSize), 10) || 20;
      const offset = (pageNum - 1) * pageSizeNum;

      // Super admin can see all issues or filter by tenant
      const tenantId = getTenantScopeForSuperAdmin(req);
      const whereClause = tenantId ? 'WHERE i.tenant_id = ?' : '';
      const params = tenantId ? [tenantId] : [];

      const [countResult] = await db.execute<RowDataPacket[]>(
        `SELECT COUNT(*) as total FROM issues i ${whereClause}`,
        params
      );
      const total = (countResult[0] as { total: number }).total;

      const [rows] = await db.query<IssueRow[]>(
        `SELECT i.*, COUNT(s.id) as submission_count
         FROM issues i
         LEFT JOIN submissions s ON s.issue_id = i.id
         ${whereClause}
         GROUP BY i.id
         ORDER BY i.created_at DESC
         LIMIT ${pageSizeNum} OFFSET ${offset}`,
        params
      );

      const issues = rows.map(mapRowToIssue);

      res.json({
        success: true,
        data: {
          items: issues,
          total,
          page: pageNum,
          pageSize: pageSizeNum,
          totalPages: Math.ceil(total / pageSizeNum),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/issues/active - Get the active issue for tenant
router.get(
  '/active',
  authenticate,
  allowSuperAdminWithTenant,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScopeForSuperAdmin(req);

      if (!tenantId) {
        // Super admin without tenant scope - return null or list all active issues
        res.json({ success: true, data: null });
        return;
      }

      const [rows] = await db.execute<IssueRow[]>(
        `SELECT i.*, COUNT(s.id) as submission_count
         FROM issues i
         LEFT JOIN submissions s ON s.issue_id = i.id
         WHERE i.tenant_id = ? AND i.status = 'ACTIVE'
         GROUP BY i.id`,
        [tenantId]
      );

      const issue = rows[0];

      if (!issue) {
        res.json({ success: true, data: null });
        return;
      }

      res.json({ success: true, data: mapRowToIssue(issue) });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/issues/:id - Get a single issue
router.get(
  '/:id',
  authenticate,
  allowSuperAdminWithTenant,
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id!;
      const tenantId = getTenantScopeForSuperAdmin(req);

      // Super admin can access any issue
      const whereClause = isSuperAdmin(req) ? 'WHERE i.id = ?' : 'WHERE i.id = ? AND i.tenant_id = ?';
      const params = isSuperAdmin(req) ? [id] : [id, tenantId];

      const [rows] = await db.execute<IssueRow[]>(
        `SELECT i.*, COUNT(s.id) as submission_count
         FROM issues i
         LEFT JOIN submissions s ON s.issue_id = i.id
         ${whereClause}
         GROUP BY i.id`,
        params
      );

      const issue = rows[0];

      if (!issue) {
        throw new AppError(404, 'Issue not found');
      }

      res.json({ success: true, data: mapRowToIssue(issue) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/issues - Create a new issue (Super Admin can create for any tenant by specifying tenantId)
router.post(
  '/',
  authenticate,
  allowSuperAdminWithTenant,
  authorize('FANZINE_ADMIN', 'SUPER_ADMIN'),
  validate(createIssueSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { title } = req.body as z.infer<typeof createIssueSchema>;

      // Super admin must specify tenantId, regular users use their own tenant
      let tenantId: number;
      if (isSuperAdmin(req)) {
        const specifiedTenantId = getTenantScopeForSuperAdmin(req);
        if (!specifiedTenantId) {
          throw new AppError(400, 'Super Admin must specify tenantId to create an issue');
        }
        tenantId = specifiedTenantId;
      } else {
        tenantId = getTenantScope(req);
      }

      const [result] = await db.execute<ResultSetHeader>(
        'INSERT INTO issues (tenant_id, title, status) VALUES (?, ?, ?)',
        [tenantId, title, 'DRAFT']
      );

      const [rows] = await db.execute<IssueRow[]>(
        'SELECT * FROM issues WHERE id = ?',
        [result.insertId]
      );

      res.status(201).json({ success: true, data: mapRowToIssue(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/issues/:id - Update an issue (Super Admin can update any issue)
router.put(
  '/:id',
  authenticate,
  allowSuperAdminWithTenant,
  authorize('FANZINE_ADMIN', 'SUPER_ADMIN'),
  validateParams(idParamSchema),
  validate(updateIssueSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id!;
      const updates = req.body as z.infer<typeof updateIssueSchema>;

      // Super admin can update any issue, regular users only their tenant's
      let existing: IssueRow[];
      if (isSuperAdmin(req)) {
        const [rows] = await db.execute<IssueRow[]>(
          'SELECT * FROM issues WHERE id = ?',
          [id]
        );
        existing = rows;
      } else {
        const tenantId = getTenantScope(req);
        const [rows] = await db.execute<IssueRow[]>(
          'SELECT * FROM issues WHERE id = ? AND tenant_id = ?',
          [id, tenantId]
        );
        existing = rows;
      }

      if (existing.length === 0) {
        throw new AppError(404, 'Issue not found');
      }

      const issueTenantId = existing[0]!.tenant_id;

      // If setting to ACTIVE, ensure no other issue is ACTIVE for that tenant
      if (updates.status === 'ACTIVE') {
        const [activeIssues] = await db.execute<IssueRow[]>(
          'SELECT id FROM issues WHERE tenant_id = ? AND status = ? AND id != ?',
          [issueTenantId, 'ACTIVE', id]
        );

        if (activeIssues.length > 0) {
          throw new AppError(400, 'Another issue is already active. Please close it first.');
        }
      }

      const fields: string[] = [];
      const values: unknown[] = [];

      if (updates.title !== undefined) {
        fields.push('title = ?');
        values.push(updates.title);
      }
      if (updates.status !== undefined) {
        fields.push('status = ?');
        values.push(updates.status);
      }

      if (fields.length > 0) {
        values.push(id);
        await db.execute(
          `UPDATE issues SET ${fields.join(', ')} WHERE id = ?`,
          values
        );
      }

      const [rows] = await db.execute<IssueRow[]>(
        'SELECT * FROM issues WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToIssue(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/issues/:id/activate - Activate an issue (Super Admin can activate any issue)
router.post(
  '/:id/activate',
  authenticate,
  allowSuperAdminWithTenant,
  authorize('FANZINE_ADMIN', 'SUPER_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id!;

      // Super admin can activate any issue, regular users only their tenant's
      let existing: IssueRow[];
      if (isSuperAdmin(req)) {
        const [rows] = await db.execute<IssueRow[]>(
          'SELECT * FROM issues WHERE id = ?',
          [id]
        );
        existing = rows;
      } else {
        const tenantId = getTenantScope(req);
        const [rows] = await db.execute<IssueRow[]>(
          'SELECT * FROM issues WHERE id = ? AND tenant_id = ?',
          [id, tenantId]
        );
        existing = rows;
      }

      if (existing.length === 0) {
        throw new AppError(404, 'Issue not found');
      }

      const issueTenantId = existing[0]!.tenant_id;

      // Check for existing active issue in the same tenant
      const [activeIssues] = await db.execute<IssueRow[]>(
        'SELECT id FROM issues WHERE tenant_id = ? AND status = ? AND id != ?',
        [issueTenantId, 'ACTIVE', id]
      );

      if (activeIssues.length > 0) {
        throw new AppError(400, 'Another issue is already active. Please close it first.');
      }

      await db.execute(
        'UPDATE issues SET status = ? WHERE id = ?',
        ['ACTIVE', id]
      );

      const [rows] = await db.execute<IssueRow[]>(
        'SELECT * FROM issues WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToIssue(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/issues/:id/close - Close an issue (Super Admin can close any issue)
router.post(
  '/:id/close',
  authenticate,
  allowSuperAdminWithTenant,
  authorize('FANZINE_ADMIN', 'SUPER_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id!;

      // Super admin can close any issue, regular users only their tenant's
      let existing: IssueRow[];
      if (isSuperAdmin(req)) {
        const [rows] = await db.execute<IssueRow[]>(
          'SELECT * FROM issues WHERE id = ?',
          [id]
        );
        existing = rows;
      } else {
        const tenantId = getTenantScope(req);
        const [rows] = await db.execute<IssueRow[]>(
          'SELECT * FROM issues WHERE id = ? AND tenant_id = ?',
          [id, tenantId]
        );
        existing = rows;
      }

      if (existing.length === 0) {
        throw new AppError(404, 'Issue not found');
      }

      await db.execute(
        'UPDATE issues SET status = ? WHERE id = ?',
        ['CLOSED', id]
      );

      const [rows] = await db.execute<IssueRow[]>(
        'SELECT * FROM issues WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToIssue(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/issues/:id - Delete an issue (Super Admin can delete any issue)
router.delete(
  '/:id',
  authenticate,
  allowSuperAdminWithTenant,
  authorize('FANZINE_ADMIN', 'SUPER_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id!;

      // Super admin can delete any issue, regular users only their tenant's
      let existing: IssueRow[];
      if (isSuperAdmin(req)) {
        const [rows] = await db.execute<IssueRow[]>(
          'SELECT * FROM issues WHERE id = ?',
          [id]
        );
        existing = rows;
      } else {
        const tenantId = getTenantScope(req);
        const [rows] = await db.execute<IssueRow[]>(
          'SELECT * FROM issues WHERE id = ? AND tenant_id = ?',
          [id, tenantId]
        );
        existing = rows;
      }

      if (existing.length === 0) {
        throw new AppError(404, 'Issue not found');
      }

      // Check if issue has submissions
      const [submissions] = await db.execute<RowDataPacket[]>(
        'SELECT COUNT(*) as count FROM submissions WHERE issue_id = ?',
        [id]
      );

      if ((submissions[0] as { count: number }).count > 0) {
        throw new AppError(400, 'Cannot delete issue with submissions. Delete submissions first.');
      }

      await db.execute('DELETE FROM issues WHERE id = ?', [id]);

      res.json({ success: true, message: 'Issue deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
