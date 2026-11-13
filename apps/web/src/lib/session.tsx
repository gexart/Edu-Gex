import type { ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UserPublicProfile, Resource, Action } from '@edugex/shared';
import { hasPermission } from '@edugex/shared';
import { api, ApiError } from './api';

export interface AuthMeResponse {
  user: UserPublicProfile;
  school: {
    id: string;
    name: string;
    code: string;
    affiliationNumber: string;
    board: string;
    logoUrl?: string | null;
    letterhead?: Record<string, unknown>;
    address?: Record<string, unknown>;
  } | null;
}

export function useSession() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await api.get<AuthMeResponse>('/api/auth/me');
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          return null;
        }
        throw e;
      }
    },
    staleTime: 60_000,
    retry: false,
  });
}

export function usePermission(resource: Resource, action: Action): boolean {
  const { data } = useSession();
  if (!data?.user) return false;
  return hasPermission(data.user.role, resource, action);
}

export function Can({
  resource,
  action,
  children,
  fallback = null,
}: {
  resource: Resource;
  action: Action;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const allowed = usePermission(resource, action);
  return <>{allowed ? children : fallback}</>;
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/api/auth/logout'),
    onSuccess: () => {
      qc.clear();
      window.location.href = '/login';
    },
  });
}

export function useRevertImpersonation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/api/auth/impersonate/revert'),
    onSuccess: () => {
      qc.invalidateQueries();
      window.location.reload();
    },
  });
}
