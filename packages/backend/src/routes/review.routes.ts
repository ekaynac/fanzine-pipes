import { Router, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import type { Review } from '@mevzular/shared';
import db from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validate, idParamSchema, validateParams } from '../middleware/validation.js';
import { getTenantScope, blockSuperAdmin } from '../middleware/tenantIsolation.js';
import type { AuthenticatedRequest } from '../types/index.js';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = Router();

// Validation schemas
const createReviewSchema = z.object({
  submissionId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
});

const updateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  comment: z.string().optional(),
});

interface ReviewRow extends RowDataPacket {
  id: number;
  submission_id: number;
  user_id: number;
  rating: number;
  comment: string | null;
  created_at: Date;
  user_email?: string;
}

function mapRowToReview(row: ReviewRow): Review & { userEmail?: string } {
  return {
    id: row.id,
    submissionId: row.submission_id,
    userId: row.user_id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.created_at,
    ...(row.user_email && { userEmail: row.user_email }),
  };
}

// GET /api/reviews - List reviews for a submission
router.get(
  '/',
  authenticate,
  blockSuperAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const submissionId = req.query.submissionId as string | undefined;

      if (!submissionId) {
        throw new AppError(400, 'submissionId query parameter is required');
      }

      // Verify submission exists and belongs to tenant
      const [submissions] = await db.execute<RowDataPacket[]>(
        'SELECT id FROM submissions WHERE id = ? AND tenant_id = ?',
        [submissionId, tenantId]
      );

      if (submissions.length === 0) {
        throw new AppError(404, 'Submission not found');
      }

      // For editors (blind review), don't show reviewer info
      const isEditor = req.user?.role === 'EDITOR';

      let query: string;
      if (isEditor) {
        query = `
          SELECT r.id, r.submission_id, r.rating, r.comment, r.created_at
          FROM reviews r
          WHERE r.submission_id = ?
          ORDER BY r.created_at DESC
        `;
      } else {
        query = `
          SELECT r.*, u.email as user_email
          FROM reviews r
          JOIN users u ON u.id = r.user_id
          WHERE r.submission_id = ?
          ORDER BY r.created_at DESC
        `;
      }

      const [rows] = await db.execute<ReviewRow[]>(query, [submissionId]);

      const reviews = rows.map(row => {
        if (isEditor) {
          return {
            id: row.id,
            submissionId: row.submission_id,
            userId: 0, // Hidden for blind review
            rating: row.rating,
            comment: row.comment,
            createdAt: row.created_at,
          };
        }
        return mapRowToReview(row);
      });

      res.json({ success: true, data: reviews });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/reviews/my - Get current user's review for a submission
router.get(
  '/my',
  authenticate,
  blockSuperAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const userId = req.user!.userId;
      const submissionId = req.query.submissionId as string | undefined;

      if (!submissionId) {
        throw new AppError(400, 'submissionId query parameter is required');
      }

      // Verify submission exists and belongs to tenant
      const [submissions] = await db.execute<RowDataPacket[]>(
        'SELECT id FROM submissions WHERE id = ? AND tenant_id = ?',
        [submissionId, tenantId]
      );

      if (submissions.length === 0) {
        throw new AppError(404, 'Submission not found');
      }

      const [rows] = await db.execute<ReviewRow[]>(
        'SELECT * FROM reviews WHERE submission_id = ? AND user_id = ?',
        [submissionId, userId]
      );

      const review = rows[0];

      res.json({ success: true, data: review ? mapRowToReview(review) : null });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/reviews/stats/:submissionId - Get review statistics
router.get(
  '/stats/:submissionId',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const submissionId = req.params.submissionId!;

      // Verify submission exists and belongs to tenant
      const [submissions] = await db.execute<RowDataPacket[]>(
        'SELECT id FROM submissions WHERE id = ? AND tenant_id = ?',
        [submissionId, tenantId]
      );

      if (submissions.length === 0) {
        throw new AppError(404, 'Submission not found');
      }

      const [statsResult] = await db.execute<RowDataPacket[]>(
        `SELECT
           COUNT(*) as total_reviews,
           AVG(rating) as average_rating,
           SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) as rating_1,
           SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) as rating_2,
           SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as rating_3,
           SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) as rating_4,
           SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as rating_5
         FROM reviews WHERE submission_id = ?`,
        [submissionId]
      );

      const stats = statsResult[0] as {
        total_reviews: number;
        average_rating: number | null;
        rating_1: number;
        rating_2: number;
        rating_3: number;
        rating_4: number;
        rating_5: number;
      };

      res.json({
        success: true,
        data: {
          submissionId: parseInt(submissionId, 10),
          totalReviews: stats.total_reviews,
          averageRating: stats.average_rating ? parseFloat(stats.average_rating.toFixed(2)) : 0,
          ratings: {
            1: stats.rating_1,
            2: stats.rating_2,
            3: stats.rating_3,
            4: stats.rating_4,
            5: stats.rating_5,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/reviews - Create a review
router.post(
  '/',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN', 'EDITOR'),
  validate(createReviewSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const userId = req.user!.userId;
      const { submissionId, rating, comment } = req.body as z.infer<typeof createReviewSchema>;

      // Verify submission exists, belongs to tenant, is IN_REVIEW, and parent issue is ACTIVE
      const [submissions] = await db.execute<RowDataPacket[]>(
        `SELECT s.id, s.status, i.status as issue_status
         FROM submissions s
         JOIN issues i ON i.id = s.issue_id
         WHERE s.id = ? AND s.tenant_id = ?`,
        [submissionId, tenantId]
      );

      if (submissions.length === 0) {
        throw new AppError(404, 'Submission not found');
      }

      const submission = submissions[0] as { status: string; issue_status: string };

      if (submission.issue_status !== 'ACTIVE') {
        throw new AppError(400, 'Can only review submissions from ACTIVE issues');
      }

      if (submission.status !== 'IN_REVIEW') {
        throw new AppError(400, 'Can only review submissions that are IN_REVIEW');
      }

      // Check if user already reviewed this submission
      const [existingReviews] = await db.execute<RowDataPacket[]>(
        'SELECT id FROM reviews WHERE submission_id = ? AND user_id = ?',
        [submissionId, userId]
      );

      if (existingReviews.length > 0) {
        throw new AppError(409, 'You have already reviewed this submission');
      }

      const [result] = await db.execute<ResultSetHeader>(
        'INSERT INTO reviews (submission_id, user_id, rating, comment) VALUES (?, ?, ?, ?)',
        [submissionId, userId, rating, comment || null]
      );

      const [rows] = await db.execute<ReviewRow[]>(
        'SELECT * FROM reviews WHERE id = ?',
        [result.insertId]
      );

      res.status(201).json({ success: true, data: mapRowToReview(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/reviews/:id - Update a review
router.put(
  '/:id',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN', 'EDITOR'),
  validateParams(idParamSchema),
  validate(updateReviewSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const userId = req.user!.userId;
      const id = req.params.id!;
      const updates = req.body as z.infer<typeof updateReviewSchema>;

      // Verify review exists, belongs to user, AND is within tenant scope
      const [existing] = await db.execute<ReviewRow[]>(
        `SELECT r.* FROM reviews r
         JOIN submissions s ON s.id = r.submission_id
         WHERE r.id = ? AND r.user_id = ? AND s.tenant_id = ?`,
        [id, userId, tenantId]
      );

      if (existing.length === 0) {
        throw new AppError(404, 'Review not found or not owned by you');
      }

      const fields: string[] = [];
      const values: unknown[] = [];

      if (updates.rating !== undefined) {
        fields.push('rating = ?');
        values.push(updates.rating);
      }
      if (updates.comment !== undefined) {
        fields.push('comment = ?');
        values.push(updates.comment);
      }

      if (fields.length > 0) {
        values.push(id, userId);
        await db.execute(
          `UPDATE reviews SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
          values
        );
      }

      const [rows] = await db.execute<ReviewRow[]>(
        'SELECT * FROM reviews WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToReview(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/reviews/:id - Delete a review
router.delete(
  '/:id',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN', 'EDITOR'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const userId = req.user!.userId;
      const userRole = req.user!.role;
      const id = req.params.id!;

      // Verify review exists AND is within tenant scope
      // Regular users can only delete their own reviews
      // Admins can delete any review within their tenant
      let query = `
        SELECT r.* FROM reviews r
        JOIN submissions s ON s.id = r.submission_id
        WHERE r.id = ? AND s.tenant_id = ?
      `;
      const params: unknown[] = [id, tenantId];

      if (userRole === 'EDITOR') {
        query = `
          SELECT r.* FROM reviews r
          JOIN submissions s ON s.id = r.submission_id
          WHERE r.id = ? AND s.tenant_id = ? AND r.user_id = ?
        `;
        params.push(userId);
      }

      const [existing] = await db.execute<ReviewRow[]>(query, params);

      if (existing.length === 0) {
        throw new AppError(404, 'Review not found');
      }

      await db.execute('DELETE FROM reviews WHERE id = ?', [id]);

      res.json({ success: true, message: 'Review deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
