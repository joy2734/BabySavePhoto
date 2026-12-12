import { currentLanguage, tr } from './language';

const englishErrors: Record<string, string> = {
  INVALID_CREDENTIALS: 'Check your email and password.', EMAIL_EXISTS: 'This email is already registered.',
  INVALID_INVITE: 'Invalid or expired invitation.', ALREADY_JOINED: 'You already joined this album.',
  INVALID_DATE: 'Check the date.', INVALID_IMAGE: 'Check the image format and size.',
  INVALID_INPUT: 'Check the required fields and their format.', NOT_FOUND: 'Item unavailable.',
  OVERLAP: 'Sleep records cannot overlap.', DUPLICATE: 'This record already exists.',
  BUSY: 'Another video is being created. Please try again later.', TOO_LARGE: 'The file is too large.',
  UNAUTHORIZED: 'Please sign in again.', SESSION_EXPIRED: 'Please sign in again.',
  FORBIDDEN: 'Permission denied.', PASSWORD: 'Check your password.',
};
export type User = { id: string; email: string; name: string };
export type Child = { id: string; ownerId: string; name: string; birthDate: string | null; dueDate?: string; avatar?: string; createdAt: string };
export type Photo = { id: string; childId: string; ownerId: string; dataUri: string; videoType?: 'video/mp4' | 'video/quicktime'; takenAt: string; caption: string; favorite: boolean; visibility: 'private' | 'family'; likes: string[]; comments: { id: string; userId: string; name: string; body: string; createdAt: string }[] };
export type Care = { id: string; childId: string; type: 'feeding' | 'sleep' | 'diaper'; startedAt: string; endedAt?: string; detail: string; amountMl?: number; memo: string };
export type Notification = { postId?: string; english?: string; id: string; childId: string; photoId?: string; message: string; createdAt: string; readAt?: string };

export const baseUrl = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
export async function api<T>(path: string, options: { method?: string; token?: string; body?: object; timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);
  try {
    const response = await fetch(`${baseUrl}/api${path}`, {
      method: options.method ?? 'GET',
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const payload = await response.json();
    if (!response.ok && currentLanguage() === 'en')
      throw new Error(englishErrors[payload?.error?.code] ?? 'Could not complete this request. Check your input and try again.');
    if (!response.ok) throw new Error(payload?.error?.message ?? `서버 오류 (${response.status})`);
    return payload as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw new Error(tr('요청 시간이 초과되었습니다. 다시 시도해 주세요.', 'Request timed out. Please try again.'));
    throw error;
  } finally { clearTimeout(timeout); }
}
