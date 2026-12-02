import { apiRequest } from './api';

export function fetchNotifications() {
  return apiRequest('/api/notifications');
}

/** Marks the given ids read, or all of them when ids is omitted. */
export function markNotificationsRead(ids) {
  return apiRequest('/api/notifications/read', { method: 'POST', body: { ids } });
}
