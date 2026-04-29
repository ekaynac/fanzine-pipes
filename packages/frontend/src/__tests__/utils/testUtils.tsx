import { ReactElement, ReactNode } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { AuthContext } from '../../contexts/AuthContext';
import { theme } from '../../theme';
import type { AppContextType, User } from '../../types';

interface TestProviderOptions {
  initialRoute?: string;
  user?: User | null;
  isAuthenticated?: boolean;
  queryClient?: QueryClient;
}

/**
 * Create a test query client with sensible defaults
 */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

/**
 * Create mock auth context value
 */
export function createMockAuthContext(
  overrides?: Partial<AppContextType>
): AppContextType {
  return {
    isAuthenticated: false,
    user: null,
    token: null,
    isLoading: false,
    login: async () => {},
    logout: () => {},
    acceptInvitation: async () => {},
    ...overrides,
  };
}

/**
 * Wrapper component with all necessary providers
 */
export function AllProviders({
  children,
  options = {},
}: {
  children: ReactNode;
  options?: TestProviderOptions;
}) {
  const {
    initialRoute = '/',
    user = null,
    isAuthenticated = false,
    queryClient = createTestQueryClient(),
  } = options;

  // Set initial route if provided
  if (initialRoute !== '/') {
    window.history.pushState({}, 'Test page', initialRoute);
  }

  const mockAuthValue = createMockAuthContext({
    user,
    isAuthenticated,
    token: isAuthenticated ? 'mock-token' : null,
  });

  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={mockAuthValue}>
        <ThemeProvider theme={theme}>
          <BrowserRouter>{children}</BrowserRouter>
        </ThemeProvider>
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}

/**
 * Custom render function that wraps component with all providers
 */
export function renderWithProviders(
  ui: ReactElement,
  options: TestProviderOptions & Omit<RenderOptions, 'wrapper'> = {}
) {
  const { initialRoute, user, isAuthenticated, queryClient, ...renderOptions } = options;

  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AllProviders options={{ initialRoute, user, isAuthenticated, queryClient }}>
      {children}
    </AllProviders>
  );

  return {
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
    queryClient: queryClient || createTestQueryClient(),
  };
}

/**
 * Create mock users for testing
 */
export const mockUsers = {
  superAdmin: {
    id: 1,
    tenantId: 1,
    email: 'admin@mevzular.com',
    role: 'SUPER_ADMIN' as const,
    invitationToken: null,
    invitationAcceptedAt: new Date('2024-01-01'),
    createdAt: new Date('2024-01-01'),
  },
  fanzineAdmin: {
    id: 2,
    tenantId: 1,
    email: 'admin@default.com',
    role: 'FANZINE_ADMIN' as const,
    invitationToken: null,
    invitationAcceptedAt: new Date('2024-01-01'),
    createdAt: new Date('2024-01-01'),
  },
  editor: {
    id: 3,
    tenantId: 1,
    email: 'editor@default.com',
    role: 'EDITOR' as const,
    invitationToken: null,
    invitationAcceptedAt: new Date('2024-01-01'),
    createdAt: new Date('2024-01-01'),
  },
};

// Re-export everything from @testing-library/react
export * from '@testing-library/react';
export { userEvent } from '@testing-library/user-event';
