import type { AuthUser, Expense, FamilyGroup, Member, Payment, Trip } from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '/api';
const TOKEN_STORAGE_KEY = 'tripkhata-auth-tokens-v1';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredTokens(): StoredTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTokens>;
    if (parsed.accessToken && parsed.refreshToken) {
      return { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken };
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens: StoredTokens | null): void {
  if (!tokens) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return;
  }
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

let refreshPromise: Promise<StoredTokens | null> | null = null;

async function refreshSession(): Promise<StoredTokens | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const current = getStoredTokens();
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ refreshToken: current?.refreshToken }),
      });

      if (!res.ok) {
        setStoredTokens(null);
        return null;
      }

      const data = (await res.json()) as {
        accessToken: string;
        refreshToken: string;
      };
      const next = { accessToken: data.accessToken, refreshToken: data.refreshToken };
      setStoredTokens(next);
      return next;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOnAuth = true
): Promise<T> {
  const tokens = getStoredTokens();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (tokens?.accessToken) {
    headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && retryOnAuth && !path.startsWith('/auth/')) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return apiRequest<T>(path, options, false);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message =
      body?.error?.message || `Request failed with status ${res.status}`;
    const code = body?.error?.code || 'API_ERROR';
    throw new ApiError(message, res.status, code);
  }

  return body as T;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export const authApi = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    upiId?: string;
  }): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    return data;
  },

  async logout(): Promise<void> {
    const tokens = getStoredTokens();
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: tokens?.refreshToken }),
      });
    } finally {
      setStoredTokens(null);
    }
  },

  async me(): Promise<{ user: AuthUser }> {
    return apiRequest<{ user: AuthUser }>('/auth/me');
  },
};

export interface InvitePreview {
  trip: {
    id: string;
    name: string;
    destination: string;
    startDate: string;
    endDate: string;
    members: {
      id: string;
      name: string;
      initials: string;
      avatarColor: string;
      isClaimed: boolean;
    }[];
  };
}

export const tripsApi = {
  list(): Promise<{ trips: Trip[]; expenses: Expense[]; payments: Payment[] }> {
    return apiRequest('/trips');
  },

  create(payload: Omit<Trip, 'id' | 'createdAt' | 'inviteCode' | 'ownerId'>): Promise<{ trip: Trip }> {
    return apiRequest('/trips', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(tripId: string, payload: Partial<Trip>): Promise<{ trip: Trip }> {
    return apiRequest(`/trips/${tripId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  delete(tripId: string): Promise<{ ok: boolean }> {
    return apiRequest(`/trips/${tripId}`, { method: 'DELETE' });
  },

  seedSample(): Promise<{ trip: Trip; expenses: Expense[]; payments: Payment[] }> {
    return apiRequest('/trips/seed-sample', { method: 'POST' });
  },

  previewInvite(inviteCode: string): Promise<InvitePreview> {
    return apiRequest(`/trips/join/${encodeURIComponent(inviteCode)}`);
  },

  joinInvite(inviteCode: string, claimMemberId?: string): Promise<{ trip: Trip }> {
    return apiRequest(`/trips/join/${encodeURIComponent(inviteCode)}`, {
      method: 'POST',
      body: JSON.stringify({ claimMemberId }),
    });
  },

  regenerateInvite(tripId: string): Promise<{ id: string; inviteCode: string }> {
    return apiRequest(`/trips/${tripId}/invite/regenerate`, { method: 'POST' });
  },

  addMember(
    tripId: string,
    payload: Omit<Member, 'id' | 'initials'>
  ): Promise<{ member: Member }> {
    return apiRequest(`/trips/${tripId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMember(
    tripId: string,
    memberId: string,
    payload: Partial<Member>
  ): Promise<{ member: Member }> {
    return apiRequest(`/trips/${tripId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteMember(tripId: string, memberId: string): Promise<{ ok: boolean }> {
    return apiRequest(`/trips/${tripId}/members/${memberId}`, {
      method: 'DELETE',
    });
  },

  addFamilyGroup(
    tripId: string,
    payload: Omit<FamilyGroup, 'id'>
  ): Promise<{ familyGroup: FamilyGroup }> {
    return apiRequest(`/trips/${tripId}/family-groups`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteFamilyGroup(tripId: string, groupId: string): Promise<{ ok: boolean }> {
    return apiRequest(`/trips/${tripId}/family-groups/${groupId}`, {
      method: 'DELETE',
    });
  },
};

export const expensesApi = {
  create(
    tripId: string,
    payload: Omit<Expense, 'id' | 'tripId' | 'createdAt'>
  ): Promise<{ expense: Expense }> {
    return apiRequest(`/trips/${tripId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(
    tripId: string,
    expenseId: string,
    payload: Omit<Expense, 'id' | 'tripId' | 'createdAt'>
  ): Promise<{ expense: Expense }> {
    return apiRequest(`/trips/${tripId}/expenses/${expenseId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  delete(tripId: string, expenseId: string): Promise<{ ok: boolean }> {
    return apiRequest(`/trips/${tripId}/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  },
};

export const paymentsApi = {
  create(
    tripId: string,
    payload: Omit<Payment, 'id' | 'tripId' | 'createdAt'>
  ): Promise<{ payment: Payment }> {
    return apiRequest(`/trips/${tripId}/payments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  delete(tripId: string, paymentId: string): Promise<{ ok: boolean }> {
    return apiRequest(`/trips/${tripId}/payments/${paymentId}`, {
      method: 'DELETE',
    });
  },
};
