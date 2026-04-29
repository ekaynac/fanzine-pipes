import { Router, type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { LoginResponse, User } from '@mevzular/shared';
import db from '../config/database.js';
import { generateToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validation.js';
import type { RowDataPacket } from 'mysql2';

const router = Router();

// Validation schemas
const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const acceptInvitationSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

interface UserRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  email: string;
  password_hash: string;
  role: 'SUPER_ADMIN' | 'FANZINE_ADMIN' | 'EDITOR';
  invitation_token: string | null;
  invitation_accepted_at: Date | null;
  created_at: Date;
}

// POST /api/auth/login
router.post(
  '/login',
  validate(loginSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password } = req.body as z.infer<typeof loginSchema>;

      const [rows] = await db.execute<UserRow[]>(
        'SELECT * FROM users WHERE email = ?',
        [email]
      );

      const user = rows[0];

      if (!user) {
        throw new AppError(401, 'Invalid email or password');
      }

      const isValidPassword = await bcrypt.compare(password, user.password_hash);

      if (!isValidPassword) {
        throw new AppError(401, 'Invalid email or password');
      }

      if (user.invitation_token && !user.invitation_accepted_at) {
        throw new AppError(401, 'Please accept your invitation first');
      }

      const token = generateToken({
        userId: user.id,
        tenantId: user.tenant_id,
        role: user.role,
        email: user.email,
      });

      const userResponse: Omit<User, 'passwordHash'> = {
        id: user.id,
        tenantId: user.tenant_id,
        email: user.email,
        role: user.role,
        invitationToken: user.invitation_token,
        invitationAcceptedAt: user.invitation_accepted_at,
        createdAt: user.created_at,
      };

      const response: LoginResponse = {
        token,
        user: userResponse,
      };

      res.json({ success: true, data: response });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/auth/accept-invitation
router.post(
  '/accept-invitation',
  validate(acceptInvitationSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token, password } = req.body as z.infer<typeof acceptInvitationSchema>;

      const [rows] = await db.execute<UserRow[]>(
        'SELECT * FROM users WHERE invitation_token = ? AND invitation_accepted_at IS NULL',
        [token]
      );

      const user = rows[0];

      if (!user) {
        throw new AppError(400, 'Invalid or expired invitation token');
      }

      const passwordHash = await bcrypt.hash(password, 10);

      await db.execute(
        'UPDATE users SET password_hash = ?, invitation_accepted_at = NOW() WHERE id = ?',
        [passwordHash, user.id]
      );

      const jwtToken = generateToken({
        userId: user.id,
        tenantId: user.tenant_id,
        role: user.role,
        email: user.email,
      });

      const userResponse: Omit<User, 'passwordHash'> = {
        id: user.id,
        tenantId: user.tenant_id,
        email: user.email,
        role: user.role,
        invitationToken: null,
        invitationAcceptedAt: new Date(),
        createdAt: user.created_at,
      };

      res.json({
        success: true,
        data: { token: jwtToken, user: userResponse },
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/auth/me
router.get(
  '/me',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new AppError(401, 'Authentication required');
      }

      // This will be handled by the authenticate middleware when integrated
      // For now, we just verify the token exists
      res.json({ success: true, message: 'Token validation endpoint' });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/auth/validate-invitation - Validate invitation token (public endpoint)
router.get(
  '/validate-invitation',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = req.query.token as string | undefined;

      if (!token) {
        throw new AppError(400, 'Invitation token is required');
      }

      const [rows] = await db.execute<(UserRow & { tenant_name?: string; tenant_slug?: string })[]>(
        `SELECT u.email, u.role, t.name as tenant_name, t.slug as tenant_slug
         FROM users u
         JOIN tenants t ON t.id = u.tenant_id
         WHERE u.invitation_token = ? AND u.invitation_accepted_at IS NULL`,
        [token]
      );

      const user = rows[0];

      if (!user) {
        throw new AppError(400, 'Invalid or expired invitation token');
      }

      res.json({
        success: true,
        data: {
          email: user.email,
          role: user.role,
          tenantName: user.tenant_name,
          tenantSlug: user.tenant_slug,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
