import type { Response, NextFunction } from 'express';
import { AppError } from './errorHandler.js';
import type { AuthenticatedRequest } from '../types/index.js';

export function requireTenant(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.tenantId) {
    next(new AppError(400, 'Tenant context required'));
    return;
  }
  next();
}

export function isSuperAdmin(req: AuthenticatedRequest): boolean {
  return req.user?.role === 'SUPER_ADMIN';
}

export function canAccessTenant(
  req: AuthenticatedRequest,
  targetTenantId: number
): boolean {
  if (isSuperAdmin(req)) {
    return true;
  }
  return req.tenantId === targetTenantId;
}

export function getTenantScope(req: AuthenticatedRequest): number {
  if (!req.tenantId) {
    throw new AppError(400, 'Tenant context required');
  }
  return req.tenantId;
}

/**
 * Gets the tenant scope for the request.
 * For super admin, returns the tenantId from query/body if provided, otherwise null.
 * For other users, returns their tenant ID.
 */
export function getTenantScopeForSuperAdmin(req: AuthenticatedRequest): number | null {
  if (isSuperAdmin(req)) {
    // Super admin can specify a tenant via query or body
    const tenantIdFromQuery = req.query.tenantId;
    const tenantIdFromBody = req.body?.tenantId;
    const tenantId = tenantIdFromQuery || tenantIdFromBody;

    if (tenantId) {
      return parseInt(String(tenantId), 10);
    }
    return null; // Super admin without specific tenant scope
  }
  return req.tenantId || null;
}

export function buildTenantWhereClause(
  req: AuthenticatedRequest,
  tableAlias?: string
): { clause: string; params: number[] } {
  const tenantId = getTenantScope(req);
  const prefix = tableAlias ? `${tableAlias}.` : '';
  return {
    clause: `${prefix}tenant_id = ?`,
    params: [tenantId],
  };
}

/**
 * Middleware that blocks super admin from content endpoints.
 * Use this only for endpoints that truly should not be accessible to super admin.
 * @deprecated Use allowSuperAdminWithTenant instead for most content routes
 */
export function blockSuperAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (isSuperAdmin(req)) {
    next(new AppError(403, 'Super Admin cannot access content endpoints'));
    return;
  }
  next();
}

/**
 * Middleware that allows super admin to access content endpoints if they provide a tenant context.
 * Super admin must include tenantId in query or body params.
 */
export function allowSuperAdminWithTenant(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (isSuperAdmin(req)) {
    const tenantId = getTenantScopeForSuperAdmin(req);
    if (tenantId) {
      // Override req.tenantId for super admin with specified tenant
      req.tenantId = tenantId;
    }
  }
  next();
}

/**
 * Middleware that requires a tenant context, allowing super admin to specify one.
 */
export function requireTenantOrSuperAdminWithTenant(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (isSuperAdmin(req)) {
    const tenantId = getTenantScopeForSuperAdmin(req);
    if (tenantId) {
      req.tenantId = tenantId;
      next();
      return;
    }
    // Super admin without tenant context - allow for list operations across all tenants
    next();
    return;
  }

  if (!req.tenantId) {
    next(new AppError(400, 'Tenant context required'));
    return;
  }
  next();
}
