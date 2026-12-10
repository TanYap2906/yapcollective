import { firebaseAuth } from './firebase';
import { apiUrl } from './api';

export class AccountError extends Error {
  constructor(message: string, public code = 'account/error') { super(message); }
}
export async function accountRequest<T>(operation?: string, payload?: unknown, section?: string): Promise<T> {
  const auth = firebaseAuth();
  await auth.authStateReady();
  if (!auth.currentUser) throw new AccountError('Please sign in again.', 'auth/required');
  const token = await auth.currentUser.getIdToken();
  let response: Response;
  try {
    response = await fetch(apiUrl(`/api/account${section ? `?section=${encodeURIComponent(section)}` : ''}`), {
      method: operation ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, ...(operation ? { 'Content-Type': 'application/json' } : {}) },
      body: operation ? JSON.stringify({ operation, payload }) : undefined,
      signal: AbortSignal.timeout(operation === 'judgeMotion' || operation === 'gradeWriting' ? 180000 : 90000),
    });
  } catch { throw new AccountError('Could not reach your account server. Check your connection and try again; the server may be waking up. Your saved data has not been deleted.', 'account/network'); }
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new AccountError(result?.error ?? 'Your account could not be loaded. Please try again.', result?.code);
  return result as T;
}
