import { ApiError } from './api';
import type { ExperienceKind } from '@shared/types';

async function json(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const data = await json(res);
  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : 'Something went wrong. Please try again.',
      res.status,
    );
  }
  return data as T;
}

export interface CreateExperienceResult {
  id: string;
  url: string;
  hostUrl?: string;
  expiresAt: number;
  revealAt?: number;
}

export function createExperience(
  kind: ExperienceKind,
  body: Record<string, unknown>,
): Promise<CreateExperienceResult> {
  return request<CreateExperienceResult>(`/api/x/${kind}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export interface ExperienceView<T = Record<string, unknown>> {
  id: string;
  kind: string;
  createdAt: number;
  expiresAt: number;
  data: T;
  status?: 'locked';
  unlockAt?: number;
}

export function getExperience<T = Record<string, unknown>>(
  kind: string,
  id: string,
): Promise<ExperienceView<T>> {
  return request<ExperienceView<T>>(`/api/x/${kind}/${encodeURIComponent(id)}`);
}

export interface LockedExperience {
  status: 'locked';
  unlockAt: number;
  recipient?: string;
  from?: string;
  count?: number;
}

/** Read an experience that may still be sealed (HTTP 403 with a status). */
export async function getExperienceMaybeLocked<T = Record<string, unknown>>(
  kind: string,
  id: string,
): Promise<ExperienceView<T> | LockedExperience> {
  const res = await fetch(`/api/x/${kind}/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json' },
  });
  const data = await json(res);
  if (res.status === 403 && data.status === 'locked') return data as unknown as LockedExperience;
  if (!res.ok) {
    throw new ApiError(typeof data.error === 'string' ? data.error : 'Something went wrong.', res.status);
  }
  return data as unknown as ExperienceView<T>;
}

export function weddingRsvp(id: string, body: { name: string; guests: number; message?: string }) {
  return request<{ ok: true; count: number }>(`/api/x/wedding/${encodeURIComponent(id)}/rsvp`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function weddingHost(id: string, token: string) {
  return request<{ id: string; expiresAt: number; data: Record<string, unknown> }>(
    `/api/x/wedding/${encodeURIComponent(id)}/host?token=${encodeURIComponent(token)}`,
  );
}

export function shukriyaAdd(id: string, body: { name?: string; anonymous?: boolean; message: string }) {
  return request<{ ok: true; count: number }>(`/api/x/shukriya/${encodeURIComponent(id)}/messages`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function shukriyaHost(id: string, token: string) {
  return request<{ id: string; expiresAt: number; data: Record<string, unknown> }>(
    `/api/x/shukriya/${encodeURIComponent(id)}/host?token=${encodeURIComponent(token)}`,
  );
}

export function shukriyaDelete(id: string, messageId: string, token: string) {
  return request<{ ok: true; count: number }>(
    `/api/x/shukriya/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}?token=${encodeURIComponent(token)}`,
    { method: 'DELETE' },
  );
}

export interface SantaLink {
  id: string;
  name: string;
  url: string;
}

export function santaHost(id: string, token: string) {
  return request<{ id: string; expiresAt: number; data: Record<string, unknown> }>(
    `/api/x/santa/${encodeURIComponent(id)}/host?token=${encodeURIComponent(token)}`,
  );
}

export function santaDraw(id: string, token: string) {
  return request<{ ok: true; participants: SantaLink[]; alreadyDrawn?: boolean }>(
    `/api/x/santa/${encodeURIComponent(id)}/draw?token=${encodeURIComponent(token)}`,
    { method: 'POST', body: JSON.stringify({}) },
  );
}

export function santaParticipant(id: string, token: string) {
  return request<{
    status: 'waiting' | 'ok';
    name: string;
    match?: string;
    label?: 'santa' | 'qurrah';
    budget?: string;
    deadline?: string;
  }>(`/api/x/santa/${encodeURIComponent(id)}/p/${encodeURIComponent(token)}`);
}

export interface LeaderboardRow {
  name: string;
  score: number;
  total: number;
}

export function quizAnswer(id: string, body: { name: string; answers: number[] }) {
  return request<{ score: number; total: number; leaderboard: LeaderboardRow[] }>(
    `/api/x/quiz/${encodeURIComponent(id)}/answer`,
    { method: 'POST', body: JSON.stringify(body) },
  );
}

export function quizLeaderboard(id: string) {
  return request<{ leaderboard: LeaderboardRow[]; count: number }>(
    `/api/x/quiz/${encodeURIComponent(id)}/leaderboard`,
  );
}

export function quizHost(id: string, token: string) {
  return request<{ id: string; expiresAt: number; data: Record<string, unknown> }>(
    `/api/x/quiz/${encodeURIComponent(id)}/host?token=${encodeURIComponent(token)}`,
  );
}

export function decisionVote(id: string, device: string, optionId: string) {
  return request<{ ok: true; totalVotes: number }>(`/api/x/decision/${encodeURIComponent(id)}/vote`, {
    method: 'POST',
    body: JSON.stringify({ device, optionId }),
  });
}

export function decisionClose(id: string, token: string) {
  return request<{ ok: true; closedAt: number }>(
    `/api/x/decision/${encodeURIComponent(id)}/close?token=${encodeURIComponent(token)}`,
    { method: 'POST', body: JSON.stringify({}) },
  );
}

/** Stable anonymous device id for one-vote polling. */
export function deviceId(): string {
  const key = 'de-device-v1';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `d${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`.slice(0, 24);
    localStorage.setItem(key, id);
  }
  return id;
}
