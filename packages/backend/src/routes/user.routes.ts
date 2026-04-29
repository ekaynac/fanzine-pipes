import { Router, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import type { User, UserRole } from '@mevzular/shared';
import db from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validate, idParamSchema, validateParams } from '../middleware/validation.js';
import { getTenantScope, isSuperAdmin } from '../middleware/tenantIsolation.js';
import type { AuthenticatedRequest } from '../types/index.js';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = Router();

// Validation schemas
const inviteUserSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.enum(['FANZINE_ADMIN', 'EDITOR']),
});

const updateUserSchema = z.object({
  role: z.enum(['FANZINE_ADMIN', 'EDITOR']).optional(),
});

interface UserRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  email: string;
  password_hash: string;
  role: UserRole;
  invitation_token: string | null;
  invitation_accepted_at: Date | null;
  created_at: Date;
}

function mapRowToUser(row: UserRow): Omit<User, 'passwordHash'> & { invitationPending: boolean } {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    email: row.email,
    role: row.role,
    invitationToken: row.invitation_token,
    invitationAcceptedAt: row.invitation_accepted_at,
    createdAt: row.created_at,
    invitationPending: !!row.invitation_token && !row.invitation_accepted_at,
  };
}

// GET /api/users - List users for tenant
router.get(
  '/',
  authenticate,
  authorize('SUPER_ADMIN', 'FANZINE_ADMIN'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);

      // Super admin can see all users, fanzine admin only sees their tenant
      let query = 'SELECT * FROM users WHERE tenant_id = ? ORDER BY created_at DESC';
      let params: unknown[] = [tenantId];

      if (isSuperAdmin(req)) {
        // Super admin can optionally filter by tenant
        const filterTenantId = req.query.tenantId;
        if (filterTenantId) {
          query = 'SELECT * FROM users WHERE tenant_id = ? ORDER BY created_at DESC';
          params = [filterTenantId];
        } else {
          query = 'SELECT * FROM users ORDER BY created_at DESC';
          params = [];
        }
      }

      const [rows] = await db.execute<UserRow[]>(query, params);

      const users = rows.map(mapRowToUser);

      res.json({ success: true, data: users });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/users/:id - Get a single user
router.get(
  '/:id',
  authenticate,
  authorize('SUPER_ADMIN', 'FANZINE_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;

      let query = 'SELECT * FROM users WHERE id = ? AND tenant_id = ?';
      let params: unknown[] = [id, tenantId];

      if (isSuperAdmin(req)) {
        query = 'SELECT * FROM users WHERE id = ?';
        params = [id];
      }

      const [rows] = await db.execute<UserRow[]>(query, params);

      const user = rows[0];

      if (!user) {
        throw new AppError(404, 'User not found');
      }

      res.json({ success: true, data: mapRowToUser(user) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/users/invite - Invite a new user
router.post(
  '/invite',
  authenticate,
  authorize('SUPER_ADMIN', 'FANZINE_ADMIN'),
  validate(inviteUserSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const { email, role } = req.body as z.infer<typeof inviteUserSchema>;

      // Check if email already exists
      const [existing] = await db.execute<UserRow[]>(
        'SELECT id FROM users WHERE email = ?',
        [email]
      );

      if (existing.length > 0) {
        throw new AppError(409, 'A user with this email already exists');
      }

      // Generate invitation token
      const invitationToken = crypto.randomBytes(32).toString('hex');

      // Create user with invitation token (no password yet)
      const [result] = await db.execute<ResultSetHeader>(
        `INSERT INTO users (tenant_id, email, password_hash, role, invitation_token)
         VALUES (?, ?, '', ?, ?)`,
        [tenantId, email, role, invitationToken]
      );

      const [rows] = await db.execute<UserRow[]>(
        'SELECT * FROM users WHERE id = ?',
        [result.insertId]
      );

      // In a real app, send email here with invitation link
      // For now, return the token in the response (for development)
      const user = mapRowToUser(rows[0]!);

      res.status(201).json({
        success: true,
        data: user,
        // Include invitation URL for development/testing
        invitationUrl: `/accept-invitation?token=${invitationToken}`,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/users/:id/resend-invitation - Resend invitation email
router.post(
  '/:id/resend-invitation',
  authenticate,
  authorize('SUPER_ADMIN', 'FANZINE_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;

      const [existing] = await db.execute<UserRow[]>(
        'SELECT * FROM users WHERE id = ? AND tenant_id = ?',
        [id, tenantId]
      );

      if (existing.length === 0) {
        throw new AppError(404, 'User not found');
      }

      const user = existing[0]!;

      if (user.invitation_accepted_at) {
        throw new AppError(400, 'User has already accepted the invitation');
      }

      // Generate new invitation token
      const invitationToken = crypto.randomBytes(32).toString('hex');

      await db.execute(
        'UPDATE users SET invitation_token = ? WHERE id = ?',
        [invitationToken, id]
      );

      res.json({
        success: true,
        message: 'Invitation resent',
        invitationUrl: `/accept-invitation?token=${invitationToken}`,
      });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/users/:id - Update user role
router.put(
  '/:id',
  authenticate,
  authorize('SUPER_ADMIN', 'FANZINE_ADMIN'),
  validateParams(idParamSchema),
  validate(updateUserSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;
      const updates = req.body as z.infer<typeof updateUserSchema>;

      // Prevent self-modification
      if (req.user?.userId === parseInt(id, 10)) {
        throw new AppError(400, 'Cannot modify your own account');
      }

      let query = 'SELECT * FROM users WHERE id = ? AND tenant_id = ?';
      let params: unknown[] = [id, tenantId];

      if (isSuperAdmin(req)) {
        query = 'SELECT * FROM users WHERE id = ?';
        params = [id];
      }

      const [existing] = await db.execute<UserRow[]>(query, params);

      if (existing.length === 0) {
        throw new AppError(404, 'User not found');
      }

      // Prevent modifying super admins unless you're a super admin
      if (existing[0]!.role === 'SUPER_ADMIN' && !isSuperAdmin(req)) {
        throw new AppError(403, 'Cannot modify super admin accounts');
      }

      if (updates.role) {
        await db.execute(
          'UPDATE users SET role = ? WHERE id = ?',
          [updates.role, id]
        );
      }

      const [rows] = await db.execute<UserRow[]>(
        'SELECT * FROM users WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToUser(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/users/:id - Delete a user
router.delete(
  '/:id',
  authenticate,
  authorize('SUPER_ADMIN', 'FANZINE_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;

      // Prevent self-deletion
      if (req.user?.userId === parseInt(id, 10)) {
        throw new AppError(400, 'Cannot delete your own account');
      }

      let query = 'SELECT * FROM users WHERE id = ? AND tenant_id = ?';
      let params: unknown[] = [id, tenantId];

      if (isSuperAdmin(req)) {
        query = 'SELECT * FROM users WHERE id = ?';
        params = [id];
      }

      const [existing] = await db.execute<UserRow[]>(query, params);

      if (existing.length === 0) {
        throw new AppError(404, 'User not found');
      }

      // Prevent deleting super admins unless you're a super admin
      if (existing[0]!.role === 'SUPER_ADMIN' && !isSuperAdmin(req)) {
        throw new AppError(403, 'Cannot delete super admin accounts');
      }

      await db.execute('DELETE FROM users WHERE id = ?', [id]);

      res.json({ success: true, message: 'User deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
