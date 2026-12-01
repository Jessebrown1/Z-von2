import { apiRequest } from './api';

export function signup({ email, password, firstName, lastName, phone }) {
  return apiRequest('/api/auth/signup', { method: 'POST', body: { email, password, firstName, lastName, phone } });
}

export function login({ email, password }) {
  return apiRequest('/api/auth/login', { method: 'POST', body: { email, password } });
}

export function loginWithGoogle(credential) {
  return apiRequest('/api/auth/google', { method: 'POST', body: { credential } });
}

export function logout() {
  return apiRequest('/api/auth/logout', { method: 'POST' });
}

export function fetchCurrentUser() {
  return apiRequest('/api/auth/me');
}

export function fetchOrderHistory() {
  return apiRequest('/api/orders');
}

export function requestPasswordReset(email) {
  return apiRequest('/api/auth/forgot-password', { method: 'POST', body: { email } });
}

export function checkResetToken(token) {
  return apiRequest(`/api/auth/reset-password/${encodeURIComponent(token)}`);
}

export function resetPassword({ token, password }) {
  return apiRequest('/api/auth/reset-password', { method: 'POST', body: { token, password } });
}
