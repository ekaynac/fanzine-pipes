import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Response, NextFunction } from 'express';
import { authenticate, authorize, generateToken } from '../../middleware/auth.js';
import type { AuthenticatedRequest } from '../../types/index.js';
import { generateTestToken, createTestUser, createSuperAdminUser, createEditorUser } from '../utils/testHelpers.js';
import { AppError } from '../../middleware/errorHandler.js';

describe('Auth Middleware', () => {
  let mockRequest: Partial<AuthenticatedRequest>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockRequest = {
      headers: {},
    };
    mockResponse = {};
    mockNext = jest.fn() as unknown as NextFunction;
  });

  describe('authenticate', () => {
    it('should authenticate user with valid token', () => {
      const user = createTestUser();
      const token = generateTestToken(user);

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      authenticate(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext);

      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user?.userId).toBe(user.userId);
      expect(mockRequest.user?.email).toBe(user.email);
      expect(mockRequest.user?.role).toBe(user.role);
      expect(mockRequest.tenantId).toBe(user.tenantId);
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should reject request without authorization header', () => {
      authenticate(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
      const error = (mockNext as jest.Mock).mock.calls[0]?.[0] as AppError;
      expect(error.statusCode).toBe(401);
      expect(error.message).toBe('Authentication required');
    });

    it('should reject request with invalid token format', () => {
      mockRequest.headers = {
        authorization: 'InvalidFormat token',
      };

      authenticate(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
      const error = (mockNext as jest.Mock).mock.calls[0]?.[0] as AppError;
      expect(error.statusCode).toBe(401);
    });

    it('should reject request with invalid token', () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-token-string',
      };

      authenticate(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
      const error = (mockNext as jest.Mock).mock.calls[0]?.[0] as AppError;
      expect(error.statusCode).toBe(401);
      expect(error.message).toBe('Invalid token');
    });
  });

  describe('authorize', () => {
    it('should allow access for authorized role', () => {
      const user = createSuperAdminUser();
      mockRequest.user = user;

      const middleware = authorize('SUPER_ADMIN');
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should allow access when user has one of multiple allowed roles', () => {
      const user = createTestUser(); // FANZINE_ADMIN
      mockRequest.user = user;

      const middleware = authorize('FANZINE_ADMIN', 'EDITOR');
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should deny access for unauthorized role', () => {
      const user = createEditorUser();
      mockRequest.user = user;

      const middleware = authorize('SUPER_ADMIN');
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
      const error = (mockNext as jest.Mock).mock.calls[0]?.[0] as AppError;
      expect(error.statusCode).toBe(403);
      expect(error.message).toBe('Insufficient permissions');
    });

    it('should deny access when user is not authenticated', () => {
      mockRequest.user = undefined;

      const middleware = authorize('SUPER_ADMIN');
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
      const error = (mockNext as jest.Mock).mock.calls[0]?.[0] as AppError;
      expect(error.statusCode).toBe(401);
      expect(error.message).toBe('Authentication required');
    });
  });

  describe('generateToken', () => {
    it('should generate a valid JWT token', () => {
      const user = createTestUser();
      const token = generateToken(user);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });

    it('should generate different tokens for different users', () => {
      const user1 = createTestUser({ userId: 1 });
      const user2 = createTestUser({ userId: 2 });

      const token1 = generateToken(user1);
      const token2 = generateToken(user2);

      expect(token1).not.toBe(token2);
    });
  });
});
