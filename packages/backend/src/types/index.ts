import type { Request } from 'express';
import type { JwtPayload } from '@mevzular/shared';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
  tenantId?: number;
}
