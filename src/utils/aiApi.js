import { apiRequest } from './api';

/** Ask the Claude-backed stylist. Throws when it isn't available, so callers can fall back. */
export function askZevonAI({ messages, context }) {
  return Promise.race([
    apiRequest('/api/ai/chat', { method: 'POST', body: { messages, context } }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('JB Stylist timed out')), 50_000)),
  ]);
}
