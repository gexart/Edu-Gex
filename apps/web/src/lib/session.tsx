import {
  can as canPerm,
  type Permission,
  type PermissionSet,
  type RoleKey,
  type Scope,
} from '@edugex/core';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { api, ApiError } from './api';

export interface Me {
  userId: string;
  isPlatformAdmin: boolean;
  impersonatedBy: string | null;
  tenant: {
    schoolId: string;
    slug: string;
    name: string;
    modules: Record<string, boolean>;
    branding: { logoKey?: string; accent?: string };
  } | null;
  member: {
    membershipId: string;
    displayName: string;
    roles: RoleKey[];
    customRoleKeys: string[];
    perms: PermissionSet;
    sectionIds: string[];
    childStudentIds: string[];
    studentId: string | null;
    staffId: string | null;
    requiresMfa: boolean;
    mfaEnabled: boolean;
  } | null;
  home: string | null;
}

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.get<Me>('/api/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
}

export function usePerm() {
  const { data } = useMe();
  return (perm: Permission, scope: Scope = 'self') =>
    Boolean(data?.member && canPerm(data.member.perms, perm, scope));
}

/** Hide UI unless the member holds the permission. Server guards remain the real check. */
export function Can({
  perm,
  scope,
  children,
  fallback = null,
}: {
  perm: Permission;
  scope?: Scope;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const can = usePerm();
  return <>{can(perm, scope) ? children : fallback}</>;
}

export const moduleEnabled = (me: Me | null | undefined, key: string) =>
  me?.tenant?.modules?.[key] !== false;
