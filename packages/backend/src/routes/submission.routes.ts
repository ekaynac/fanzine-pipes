import { Router, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import multer from 'multer';
import type { Submission, SubmissionStatus } from '@mevzular/shared';
import db from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validate, idParamSchema, validateParams, paginationSchema, validateQuery } from '../middleware/validation.js';
import { getTenantScope, blockSuperAdmin } from '../middleware/tenantIsolation.js';
import type { AuthenticatedRequest } from '../types/index.js';
import { uploadFile, getSignedDownloadUrl, deleteFile, generateFileKey } from '../services/s3.service.js';
import { parseDocument, getSupportedMimeTypes } from '../services/fileParser.service.js';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = Router();

// Multer config for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const supportedTypes = getSupportedMimeTypes();
    if (supportedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Please upload .docx or .pdf files.'));
    }
  },
});

// Validation schemas
const createSubmissionSchema = z.object({
  issueId: z.number().int().positive(),
  title: z.string().min(1, 'Title is required').max(255),
  authorName: z.string().min(1, 'Author name is required').max(255),
  contentHtml: z.string().optional(),
});

const updateSubmissionSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  authorName: z.string().min(1).max(255).optional(),
  contentHtml: z.string().optional(),
  status: z.enum(['DRAFT', 'IN_REVIEW', 'ACCEPTED', 'REJECTED']).optional(),
});

const decisionSchema = z.object({
  decision: z.enum(['PRINT', 'WEBSITE', 'REJECT'], {
    required_error: 'Decision is required',
    invalid_type_error: 'Decision must be PRINT, WEBSITE, or REJECT',
  }),
});

const listSubmissionsQuerySchema = paginationSchema.extend({
  issueId: z.coerce.number().int().positive().optional(),
  status: z.enum(['DRAFT', 'IN_REVIEW', 'ACCEPTED', 'REJECTED']).optional(),
});

interface SubmissionRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  issue_id: number;
  title: string;
  author_name: string;
  content_html: string | null;
  original_file_key: string | null;
  status: SubmissionStatus;
  publication_type: 'PRINT' | 'WEBSITE' | null;
  created_at: Date;
  updated_at: Date;
  review_count?: number;
  average_rating?: number | null;
}

function mapRowToSubmission(row: SubmissionRow, hideAuthor = false): Submission & { reviewCount?: number; averageRating?: number | null } {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    issueId: row.issue_id,
    title: row.title,
    authorName: hideAuthor ? 'Anonymous' : row.author_name,
    contentHtml: row.content_html,
    originalFileKey: row.original_file_key,
    status: row.status,
    publicationType: row.publication_type,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.review_count !== undefined && { reviewCount: row.review_count }),
    ...(row.average_rating !== undefined && { averageRating: row.average_rating }),
  };
}

// Check if user is an Editor (for blind review)
function isEditor(req: AuthenticatedRequest): boolean {
  return req.user?.role === 'EDITOR';
}

// GET /api/submissions - List submissions
router.get(
  '/',
  authenticate,
  blockSuperAdmin,
  validateQuery(listSubmissionsQuerySchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const query = req.query as unknown as {
        page?: string | number;
        pageSize?: string | number;
        issueId?: string | number;
        status?: SubmissionStatus;
      };
      const pageNum = parseInt(String(query.page || 1), 10);
      const pageSizeNum = parseInt(String(query.pageSize || 20), 10);
      const issueId = query.issueId ? parseInt(String(query.issueId), 10) : undefined;
      const status = query.status;
      const offset = (pageNum - 1) * pageSizeNum;

      let whereClause = 's.tenant_id = ?';
      const params: unknown[] = [tenantId];

      if (issueId) {
        whereClause += ' AND s.issue_id = ?';
        params.push(issueId);
      }

      if (status) {
        whereClause += ' AND s.status = ?';
        params.push(status);
      }

      const [countResult] = await db.execute<RowDataPacket[]>(
        `SELECT COUNT(*) as total FROM submissions s WHERE ${whereClause}`,
        params
      );
      const total = (countResult[0] as { total: number }).total;

      const [rows] = await db.query<SubmissionRow[]>(
        `SELECT s.*,
                COUNT(r.id) as review_count,
                AVG(r.rating) as average_rating
         FROM submissions s
         LEFT JOIN reviews r ON r.submission_id = s.id
         WHERE ${whereClause}
         GROUP BY s.id
         ORDER BY s.created_at DESC
         LIMIT ${pageSizeNum} OFFSET ${offset}`,
        params
      );

      // Hide author names from editors (blind review)
      const hideAuthor = isEditor(req);
      const submissions = rows.map(row => mapRowToSubmission(row, hideAuthor));

      res.json({
        success: true,
        data: {
          items: submissions,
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

// GET /api/submissions/:id - Get a single submission
router.get(
  '/:id',
  authenticate,
  blockSuperAdmin,
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;

      const [rows] = await db.execute<SubmissionRow[]>(
        `SELECT s.*,
                COUNT(r.id) as review_count,
                AVG(r.rating) as average_rating
         FROM submissions s
         LEFT JOIN reviews r ON r.submission_id = s.id
         WHERE s.id = ? AND s.tenant_id = ?
         GROUP BY s.id`,
        [id, tenantId]
      );

      const submission = rows[0];

      if (!submission) {
        throw new AppError(404, 'Submission not found');
      }

      // Hide author names from editors (blind review)
      const hideAuthor = isEditor(req);
      res.json({ success: true, data: mapRowToSubmission(submission, hideAuthor) });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/submissions/:id/file-url - Get signed URL for original file
router.get(
  '/:id/file-url',
  authenticate,
  blockSuperAdmin,
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;

      const [rows] = await db.execute<SubmissionRow[]>(
        'SELECT original_file_key FROM submissions WHERE id = ? AND tenant_id = ?',
        [id, tenantId]
      );

      const submission = rows[0];

      if (!submission) {
        throw new AppError(404, 'Submission not found');
      }

      if (!submission.original_file_key) {
        throw new AppError(404, 'No original file for this submission');
      }

      const url = await getSignedDownloadUrl(submission.original_file_key);

      res.json({ success: true, data: { url } });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/submissions - Create a submission (manual entry)
router.post(
  '/',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN'),
  validate(createSubmissionSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const { issueId, title, authorName, contentHtml } = req.body as z.infer<typeof createSubmissionSchema>;

      // Verify issue exists and belongs to tenant
      const [issues] = await db.execute<RowDataPacket[]>(
        'SELECT id FROM issues WHERE id = ? AND tenant_id = ?',
        [issueId, tenantId]
      );

      if (issues.length === 0) {
        throw new AppError(404, 'Issue not found');
      }

      const [result] = await db.execute<ResultSetHeader>(
        `INSERT INTO submissions (tenant_id, issue_id, title, author_name, content_html, original_file_key, status)
         VALUES (?, ?, ?, ?, ?, NULL, 'DRAFT')`,
        [tenantId, issueId, title, authorName, contentHtml || null]
      );

      const [rows] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ?',
        [result.insertId]
      );

      res.status(201).json({ success: true, data: mapRowToSubmission(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/submissions/upload - Create submission from file upload
router.post(
  '/upload',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN'),
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const file = req.file;

      if (!file) {
        throw new AppError(400, 'No file uploaded');
      }

      const { issueId, title, authorName } = req.body;

      if (!issueId || !title || !authorName) {
        throw new AppError(400, 'issueId, title, and authorName are required');
      }

      const issueIdNum = parseInt(issueId, 10);

      // Verify issue exists and belongs to tenant
      const [issues] = await db.execute<RowDataPacket[]>(
        'SELECT id FROM issues WHERE id = ? AND tenant_id = ?',
        [issueIdNum, tenantId]
      );

      if (issues.length === 0) {
        throw new AppError(404, 'Issue not found');
      }

      // Parse document to extract content
      const parsed = await parseDocument(file.buffer, file.mimetype);

      // Upload to S3
      const fileKey = generateFileKey(tenantId, issueIdNum, file.originalname);
      await uploadFile(fileKey, file.buffer, file.mimetype);

      // Create submission
      const [result] = await db.execute<ResultSetHeader>(
        `INSERT INTO submissions (tenant_id, issue_id, title, author_name, content_html, original_file_key, status)
         VALUES (?, ?, ?, ?, ?, ?, 'DRAFT')`,
        [tenantId, issueIdNum, title, authorName, parsed.html, fileKey]
      );

      const [rows] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ?',
        [result.insertId]
      );

      res.status(201).json({ success: true, data: mapRowToSubmission(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/submissions/:id - Update a submission
router.put(
  '/:id',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN'),
  validateParams(idParamSchema),
  validate(updateSubmissionSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;
      const updates = req.body as z.infer<typeof updateSubmissionSchema>;

      const [existing] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ? AND tenant_id = ?',
        [id, tenantId]
      );

      if (existing.length === 0) {
        throw new AppError(404, 'Submission not found');
      }

      const fields: string[] = [];
      const values: unknown[] = [];

      if (updates.title !== undefined) {
        fields.push('title = ?');
        values.push(updates.title);
      }
      if (updates.authorName !== undefined) {
        fields.push('author_name = ?');
        values.push(updates.authorName);
      }
      if (updates.contentHtml !== undefined) {
        fields.push('content_html = ?');
        values.push(updates.contentHtml);
      }
      if (updates.status !== undefined) {
        fields.push('status = ?');
        values.push(updates.status);
      }

      if (fields.length > 0) {
        values.push(id, tenantId);
        await db.execute(
          `UPDATE submissions SET ${fields.join(', ')} WHERE id = ? AND tenant_id = ?`,
          values
        );
      }

      const [rows] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToSubmission(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/submissions/:id/submit-for-review - Move to IN_REVIEW
router.post(
  '/:id/submit-for-review',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;

      const [existing] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ? AND tenant_id = ?',
        [id, tenantId]
      );

      if (existing.length === 0) {
        throw new AppError(404, 'Submission not found');
      }

      if (existing[0]!.status !== 'DRAFT') {
        throw new AppError(400, 'Only DRAFT submissions can be submitted for review');
      }

      await db.execute(
        'UPDATE submissions SET status = ? WHERE id = ? AND tenant_id = ?',
        ['IN_REVIEW', id, tenantId]
      );

      const [rows] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToSubmission(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/submissions/:id/decide - Admin final decision
router.post(
  '/:id/decide',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN'),
  validateParams(idParamSchema),
  validate(decisionSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;
      const { decision } = req.body as z.infer<typeof decisionSchema>;

      const [existing] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ? AND tenant_id = ?',
        [id, tenantId]
      );

      if (existing.length === 0) {
        throw new AppError(404, 'Submission not found');
      }

      if (existing[0]!.status !== 'IN_REVIEW') {
        throw new AppError(400, 'Only IN_REVIEW submissions can be decided');
      }

      // Determine status and publication_type based on decision
      let status: SubmissionStatus;
      let publicationType: 'PRINT' | 'WEBSITE' | null;

      if (decision === 'PRINT') {
        status = 'ACCEPTED';
        publicationType = 'PRINT';
      } else if (decision === 'WEBSITE') {
        status = 'ACCEPTED';
        publicationType = 'WEBSITE';
      } else {
        status = 'REJECTED';
        publicationType = null;
      }

      await db.execute(
        'UPDATE submissions SET status = ?, publication_type = ? WHERE id = ? AND tenant_id = ?',
        [status, publicationType, id, tenantId]
      );

      const [rows] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ?',
        [id]
      );

      res.json({ success: true, data: mapRowToSubmission(rows[0]!) });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/submissions/batch-upload - Create multiple submissions from file uploads
router.post(
  '/batch-upload',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN'),
  upload.array('files', 20), // Max 20 files at once
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const files = req.files as Express.Multer.File[];

      if (!files || files.length === 0) {
        throw new AppError(400, 'No files uploaded');
      }

      const { issueId } = req.body;

      if (!issueId) {
        throw new AppError(400, 'issueId is required');
      }

      const issueIdNum = parseInt(issueId, 10);

      // Verify issue exists and belongs to tenant
      const [issues] = await db.execute<RowDataPacket[]>(
        'SELECT id FROM issues WHERE id = ? AND tenant_id = ?',
        [issueIdNum, tenantId]
      );

      if (issues.length === 0) {
        throw new AppError(404, 'Issue not found');
      }

      const results: Array<{ filename: string; success: boolean; submission?: Submission; error?: string }> = [];

      for (const file of files) {
        try {
          // Extract title from filename (remove extension)
          const title = file.originalname.replace(/\.[^/.]+$/, '');
          // Default author name - can be updated later in workbench
          const authorName = 'Unknown Author';

          // Parse document to extract content
          const parsed = await parseDocument(file.buffer, file.mimetype);

          // Upload to S3
          const fileKey = generateFileKey(tenantId, issueIdNum, file.originalname);
          await uploadFile(fileKey, file.buffer, file.mimetype);

          // Create submission
          const [result] = await db.execute<ResultSetHeader>(
            `INSERT INTO submissions (tenant_id, issue_id, title, author_name, content_html, original_file_key, status)
             VALUES (?, ?, ?, ?, ?, ?, 'DRAFT')`,
            [tenantId, issueIdNum, title, authorName, parsed.html, fileKey]
          );

          const [rows] = await db.execute<SubmissionRow[]>(
            'SELECT * FROM submissions WHERE id = ?',
            [result.insertId]
          );

          results.push({
            filename: file.originalname,
            success: true,
            submission: mapRowToSubmission(rows[0]!),
          });
        } catch (error) {
          results.push({
            filename: file.originalname,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;

      res.status(201).json({
        success: true,
        message: `Uploaded ${successful} file(s) successfully${failed > 0 ? `, ${failed} failed` : ''}`,
        data: results,
      });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/submissions/:id - Delete a submission
router.delete(
  '/:id',
  authenticate,
  blockSuperAdmin,
  authorize('FANZINE_ADMIN'),
  validateParams(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = getTenantScope(req);
      const id = req.params.id!;

      const [existing] = await db.execute<SubmissionRow[]>(
        'SELECT * FROM submissions WHERE id = ? AND tenant_id = ?',
        [id, tenantId]
      );

      if (existing.length === 0) {
        throw new AppError(404, 'Submission not found');
      }

      // Delete file from S3 if exists
      if (existing[0]!.original_file_key) {
        try {
          await deleteFile(existing[0]!.original_file_key);
        } catch {
          // Log but don't fail if S3 delete fails
          console.error('Failed to delete file from S3:', existing[0]!.original_file_key);
        }
      }

      await db.execute('DELETE FROM submissions WHERE id = ? AND tenant_id = ?', [id, tenantId]);

      res.json({ success: true, message: 'Submission deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
