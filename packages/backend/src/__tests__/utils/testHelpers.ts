import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import type { JwtPayload, UserRole } from '@mevzular/shared';
import { config } from '../../config/index.js';

/**
 * Generate a valid JWT token for testing
 * @param payload - JWT payload (userId, tenantId, role, email)
 * @returns JWT token string
 */
export function generateTestToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  } as jwt.SignOptions);
}

/**
 * Create a test user payload for JWT
 * @param overrides - Optional overrides for default values
 * @returns JwtPayload object
 */
export function createTestUser(overrides?: Partial<JwtPayload>): JwtPayload {
  return {
    userId: 1,
    tenantId: 1,
    role: 'FANZINE_ADMIN' as UserRole,
    email: 'test@example.com',
    ...overrides,
  };
}

/**
 * Create a super admin test user
 */
export function createSuperAdminUser(overrides?: Partial<JwtPayload>): JwtPayload {
  return createTestUser({
    role: 'SUPER_ADMIN',
    email: 'superadmin@test.com',
    ...overrides,
  });
}

/**
 * Create an editor test user
 */
export function createEditorUser(overrides?: Partial<JwtPayload>): JwtPayload {
  return createTestUser({
    role: 'EDITOR',
    email: 'editor@test.com',
    ...overrides,
  });
}

/**
 * Mock database utilities
 */
export const mockDb = {
  /**
   * Create a mock execute function that returns specified data
   */
  execute: (data: any) => (jest.fn() as any).mockResolvedValue([data]),

  /**
   * Create a mock execute function that throws an error
   */
  executeError: (error: Error) => (jest.fn() as any).mockRejectedValue(error),
};

/**
 * Wait for a promise to resolve (useful for async tests)
 */
export const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));
