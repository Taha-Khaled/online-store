import 'server-only'
import { apiFetch } from './client'
import type { AuthResponse, AuthUser } from './types'

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  fullName: string
  email: string
  phone: string
  password: string
}

export function login(request: LoginRequest): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/login', { method: 'POST', body: request })
}

export function register(request: RegisterRequest): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/register', { method: 'POST', body: request })
}

/** Rotates the refresh token. Callers must go through `renewSession` (one refresh per token). */
export function refresh(refreshToken: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/refresh', { method: 'POST', body: { refreshToken } })
}

export function logout(refreshToken: string): Promise<void> {
  return apiFetch<void>('/api/auth/logout', { method: 'POST', body: { refreshToken } })
}

/** The current user, using the session's access token. */
export function me(): Promise<AuthUser> {
  return apiFetch<AuthUser>('/api/auth/me', { auth: true })
}
