import {
  createContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import type { User } from '@mevzular/shared';
import { authApi } from '../services/api';
import type { AppContextType, AuthState } from '../types';

const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  token: null,
  isLoading: true,
};

export const AuthContext = createContext<AppContextType | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, setState] = useState<AuthState>(initialState);

  // Initialize auth state from localStorage
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userJson = localStorage.getItem('user');

    if (token && userJson) {
      try {
        const user = JSON.parse(userJson) as User;
        setState({
          isAuthenticated: true,
          user,
          token,
          isLoading: false,
        });
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setState({ ...initialState, isLoading: false });
      }
    } else {
      setState({ ...initialState, isLoading: false });
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await authApi.login({ email, password });

    localStorage.setItem('token', response.token);
    localStorage.setItem('user', JSON.stringify(response.user));

    setState({
      isAuthenticated: true,
      user: response.user as User,
      token: response.token,
      isLoading: false,
    });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    setState({
      isAuthenticated: false,
      user: null,
      token: null,
      isLoading: false,
    });
  }, []);

  const acceptInvitation = useCallback(
    async (token: string, password: string) => {
      const response = await authApi.acceptInvitation({ token, password });

      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));

      setState({
        isAuthenticated: true,
        user: response.user as User,
        token: response.token,
        isLoading: false,
      });
    },
    []
  );

  const value: AppContextType = {
    ...state,
    login,
    logout,
    acceptInvitation,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
