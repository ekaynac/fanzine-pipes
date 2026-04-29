// Re-export all types from shared package
export * from '@mevzular/shared';

// Frontend-specific types
export interface AuthState {
  isAuthenticated: boolean;
  user: import('@mevzular/shared').User | null;
  token: string | null;
  isLoading: boolean;
}

export interface AppContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  acceptInvitation: (token: string, password: string) => Promise<void>;
}
