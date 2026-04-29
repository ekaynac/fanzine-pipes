export type UserRole = 'SUPER_ADMIN' | 'FANZINE_ADMIN' | 'EDITOR';

export interface User {
  id: number;
  tenantId: number;
  email: string;
  role: UserRole;
  invitationToken?: string | null;
  invitationAcceptedAt?: Date | null;
  createdAt: Date;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

export interface CreateUserDto {
  email: string;
  password: string;
  role: UserRole;
  tenantId: number;
}

export interface InviteUserDto {
  email: string;
  role: UserRole;
  tenantId: number;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: Omit<User, 'passwordHash'>;
}

export interface AcceptInvitationDto {
  token: string;
  password: string;
}

export interface JwtPayload {
  userId: number;
  tenantId: number;
  role: UserRole;
  email: string;
}
