import type { AuthResponse, User, ApiResponse, SnapshotRecord } from '../../shared/types';

const API_BASE_URL = '/api';

function getToken(): string | null {
  return localStorage.getItem('auth_token');
}

function setToken(token: string): void {
  localStorage.setItem('auth_token', token);
}

function removeToken(): void {
  localStorage.removeItem('auth_token');
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: data.error || `HTTP ${response.status}`,
      };
    }

    return data;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export const apiClient = {
  auth: {
    async register(username: string, email: string, password: string): Promise<ApiResponse<AuthResponse>> {
      return request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, email, password }),
      });
    },

    async login(username: string, password: string): Promise<ApiResponse<AuthResponse>> {
      const response = await request<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });

      if (response.success && response.data?.token) {
        setToken(response.data.token);
      }

      return response;
    },

    async logout(): Promise<ApiResponse<void>> {
      const response = await request<void>('/auth/logout', {
        method: 'POST',
      });
      removeToken();
      return response;
    },

    async getCurrentUser(): Promise<ApiResponse<User>> {
      return request<User>('/auth/me');
    },

    async verifyToken(token: string): Promise<ApiResponse<{ valid: boolean; userId: number; username: string }>> {
      return request('/auth/verify', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
    },
  },

  snapshots: {
    async list(limit: number = 100): Promise<ApiResponse<SnapshotRecord[]>> {
      return request<SnapshotRecord[]>(`/snapshots?limit=${limit}`);
    },

    async getByTimeRange(start: Date, end: Date, limit: number = 1000): Promise<ApiResponse<SnapshotRecord[]>> {
      const params = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString(),
        limit: String(limit),
      });
      return request<SnapshotRecord[]>(`/snapshots/range?${params.toString()}`);
    },

    async get(id: number): Promise<ApiResponse<SnapshotRecord>> {
      return request<SnapshotRecord>(`/snapshots/${id}`);
    },

    async create(snapshot: Omit<SnapshotRecord, 'id' | 'userId' | 'createdAt'>): Promise<ApiResponse<SnapshotRecord>> {
      return request<SnapshotRecord>('/snapshots', {
        method: 'POST',
        body: JSON.stringify(snapshot),
      });
    },

    async remove(id: number): Promise<ApiResponse<void>> {
      return request<void>(`/snapshots/${id}`, {
        method: 'DELETE',
      });
    },

    async getCount(): Promise<ApiResponse<{ count: number }>> {
      return request<{ count: number }>('/snapshots/stats/count');
    },
  },

  getToken,
  setToken,
  removeToken,
  isAuthenticated: () => !!getToken(),
};
