'use client';

/**
 * @file hooks/useAuth.ts
 * @description Authentication state hook.
 * Reads JWT from localStorage, decodes payload for user info.
 */

import { useState, useEffect, useCallback } from 'react';
import { tokenStorage, apiPost } from '@/lib/api';
import type { JwtPayload, AuthResponse } from '@iith/shared';

function parseJwt(token: string): JwtPayload | null {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [user, setUser] = useState<JwtPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = tokenStorage.getAccessToken();
    if (token) {
      const payload = parseJwt(token);
      if (payload?.exp && payload.exp * 1000 > Date.now()) {
        setUser(payload);
      } else {
        tokenStorage.clearTokens();
      }
    }
    setIsLoading(false);
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthResponse> => {
    const result = await apiPost<AuthResponse>('/auth/login', { email, password });
    tokenStorage.setAccessToken(result.tokens.accessToken);
    tokenStorage.setRefreshToken(result.tokens.refreshToken);
    const payload = parseJwt(result.tokens.accessToken);
    setUser(payload);
    return result;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiPost('/auth/logout');
    } catch {
      // Ignore errors — clear locally regardless
    } finally {
      tokenStorage.clearTokens();
      setUser(null);
    }
  }, []);

  return {
    user,
    isLoggedIn: !!user,
    isLoading,
    isAdmin: user?.role === 'admin' || user?.role === 'super_admin',
    isBursary: user?.role === 'bursary',
    isStudent: user?.role === 'student',
    login,
    logout,
  };
}
