import { useContext } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import type { AppContextType } from '../types';

export function useAuth(): AppContextType {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}
