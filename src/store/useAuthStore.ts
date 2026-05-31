import { create } from 'zustand';
import type { User } from '../../shared/types';
import { apiClient } from '../lib/apiClient';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: apiClient.getToken(),
  isAuthenticated: !!apiClient.getToken(),
  isLoading: false,
  error: null,

  login: async (username: string, password: string): Promise<boolean> => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.auth.login(username, password);
      if (response.success && response.data) {
        set({
          user: response.data.user,
          token: response.data.token,
          isAuthenticated: true,
          isLoading: false,
        });
        return true;
      } else {
        set({ error: response.error || '登录失败', isLoading: false });
        return false;
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : '登录失败',
        isLoading: false,
      });
      return false;
    }
  },

  register: async (username: string, email: string, password: string): Promise<boolean> => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.auth.register(username, email, password);
      if (response.success && response.data) {
        apiClient.setToken(response.data.token);
        set({
          user: response.data.user,
          token: response.data.token,
          isAuthenticated: true,
          isLoading: false,
        });
        return true;
      } else {
        set({ error: response.error || '注册失败', isLoading: false });
        return false;
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : '注册失败',
        isLoading: false,
      });
      return false;
    }
  },

  logout: async (): Promise<void> => {
    try {
      await apiClient.auth.logout();
    } catch {
      /* ignore */
    }
    apiClient.removeToken();
    set({
      user: null,
      token: null,
      isAuthenticated: false,
    });
  },

  checkAuth: async (): Promise<void> => {
    const token = apiClient.getToken();
    if (!token) {
      set({ isAuthenticated: false, user: null });
      return;
    }

    set({ isLoading: true });
    try {
      const response = await apiClient.auth.getCurrentUser();
      if (response.success && response.data) {
        set({
          user: response.data,
          isAuthenticated: true,
          isLoading: false,
        });
      } else {
        apiClient.removeToken();
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    } catch {
      apiClient.removeToken();
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  clearError: () => set({ error: null }),
}));
