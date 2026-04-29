import { Router, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import type { Tenant } from '@mevzular/shared';
import db from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validate, idParamSchema, validateParams } from '../middleware/validation.js';
import type { AuthenticatedRequest } from '../types/index.js';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = Router();

// Validation schemas
const createTenantSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .min(1, 'Slug is required')
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with dashes'),
});

const updateTenantSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with dashes')
    .optional(),
});

interface TenantRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
  created_at: Date;
}

interface TenantRowWithStats extends TenantRow {
  user_count: number;
  issue_count: number;
}

interface TenantWithStats extends Tenant {
  userCount: number;
  issueCount: number;
}

function mapRowToTenant(row: TenantRow): Tenant {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    createdAt: row.created_at,
  };
}

function mapRowToTenantWithStats(row: TenantRowWithStats): TenantWithStats {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    createdAt: row.created_at,
    userCount: row.user_count,
    issueCount: row.issue_count,
  };
}

// GET /api/tenants - List all tenants (Super Admin only)
router.get(
  '/',
  authenticate,
  authorize('SUPER_ADMIN'),
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const [rows] = await db.execute<TenantRowWithStats[]>(`
        SELECT t.*,
          COUNT(DISTINCT u.id) as user_count,
          COUNT(DISTINCT i.id) as issue_count
        FROM tenants t
        LEFT JOIN users u ON u.tenant_id = t.id
        LEFT JOIN issues i ON i.tenant_id = t.id
        GROUP BY t.id
        ORDER BY t.created_at DESC
      `);

      const tenants = rows.map(mapRowToTenantWithStats);

      res.json({ success: true, data: tenants });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/tenants/:id - Get a single tenant
router.get(
  '/:id',
  authenticate,
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id!;

      // Non-super admins can only view their own tenant
      if (req.user?.role !== 'SUPER_ADMIN' && req.tenantId !== parseInt(id, 10)) {
        throw new AppError(403, 'Access denied');
      }

      const [rows] = await db.execute<TenantRow[]>(
        'SELECT * FROM tenants WHERE id = ?',
        [id]
      );

      const tenant = rows[0];

      if (!tenant) {
        throw new AppError(404, 'Tenant not found');
      }

      res.json({ success: true, data: mapRowToTenant(tenant) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/tenants - Create a new tenant (Super Admin only)
router.post(
  '/',
  authenticate,
  authorize('SUPER_ADMIN'),
  validate(createTenantSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, slug } = req.body as z.infer<typeof createTenantSchema>;

      // Check if slug already exists
      const [existing] = await db.execute<TenantRow[]>(
        'SELECT id FROM tenants WHERE slug = ?',
        [slug]
      );

      if (existing.length > 0) {
        throw new AppError(409, 'A tenant with this slug already exists');
      }

      const [result] = await db.execute<ResultSetHeader>(
        'INSERT INTO tenants (name, slug) VALUES (?, ?)',
        [name, slug]
      );

      const [rows] = await db.execute<TenantRow[]>(
        'SELECT * FROM tenants WHERE id = ?',
        [result.insertId]
      );

      res.status(201).json({ success: true, data: mapRowToTenant(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/tenants/:id - Update a tenant (Super Admin only)
router.put(
  '/:id',
  authenticate,
  authorize('SUPER_ADMIN'),
  validateParams(idParamSchema),
  validate(updateTenantSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id!;
      const updates = req.body as z.infer<typeof updateTenantSchema>;

      // Check if tenant exists
      const [existing] = await db.execute<TenantRow[]>(
        'SELECT * FROM tenants WHERE id = ?',
        [id]
      );

      if (existing.length === 0) {
        throw new AppError(404, 'Tenant not found');
      }

      // Check if new slug conflicts
      if (updates.slug) {
        const [slugConflict] = await db.execute<TenantRow[]>(
          'SELECT id FROM tenants WHERE slug = ? AND id != ?',
          [updates.slug, id]
        );

        if (slugConflict.length > 0) {
          throw new AppError(409, 'A tenant with this slug already exists');
        }
      }

      const fields: string[] = [];
      const values: unknown[] = [];

      if (updates.name !== undefined) {
        fields.push('name = ?');
        values.push(updates.name);
      }
      if (updates.slug !== undefined) {
        fields.push('slug = ?');
        values.push(updates.slug);
      }

      if (fields.length > 0) {
        values.push(id);
        await db.execute(
          `UPDATE tenants SET ${fields.join(', ')} WHERE id = ?`,
          values
        );
      }

      const [rows] = await db.execute<TenantRow[]>(
        'SELECT * FROM tenants WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToTenant(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/tenants/:id - Delete a tenant (Super Admin only)
router.delete(
  '/:id',
  authenticate,
  authorize('SUPER_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id!;

      const [existing] = await db.execute<TenantRow[]>(
        'SELECT * FROM tenants WHERE id = ?',
        [id]
      );

      if (existing.length === 0) {
        throw new AppError(404, 'Tenant not found');
      }

      await db.execute('DELETE FROM tenants WHERE id = ?', [id]);

      res.json({ success: true, message: 'Tenant deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
