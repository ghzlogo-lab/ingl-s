import type {
  AuthStatus,
  IntegrationConfig,
  Lesson,
  LevelId,
  LevelInfo,
  SyncLogEntry,
} from './types';

export interface WorkspacePayload {
  levels: LevelInfo[];
  lessons: Lesson[];
  integration: IntegrationConfig;
  syncLogs: SyncLogEntry[];
  authSource: 'env' | 'claimed';
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erro na requisição (${res.status}).`);
  }
  return data;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const res = await fetch('/api/auth/status');
  return parseJsonResponse<AuthStatus>(res);
}

export async function claimInitialPin(
  pin: string
): Promise<{ token: string; expiresAt: string }> {
  const res = await fetch('/api/auth/claim-pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  return parseJsonResponse<{ token: string; expiresAt: string }>(res);
}

export async function loginWithPin(
  pin: string
): Promise<{ token: string; expiresAt: string }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  return parseJsonResponse<{ token: string; expiresAt: string }>(res);
}

export async function logoutTeacher(token: string): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

export async function changeTeacherPin(
  token: string,
  currentPin: string,
  newPin: string
): Promise<void> {
  const res = await fetch('/api/auth/change-pin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPin, newPin }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function fetchWorkspace(token: string): Promise<WorkspacePayload> {
  const res = await fetch('/api/teacher/workspace', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonResponse<WorkspacePayload>(res);
}

export async function updateLevelInfo(
  token: string,
  levelId: LevelId,
  payload: { name: string; description: string }
): Promise<LevelInfo> {
  const res = await fetch(`/api/teacher/levels/${levelId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ level: LevelInfo }>(res);
  return data.level;
}

export async function createLesson(
  token: string,
  payload: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ lesson: Lesson; syncLog: SyncLogEntry | null }> {
  const res = await fetch('/api/teacher/lessons', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ lesson: Lesson; syncLog: SyncLogEntry | null }>(res);
}

export async function updateLesson(
  token: string,
  id: string,
  payload: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ lesson: Lesson; syncLog: SyncLogEntry | null }> {
  const res = await fetch(`/api/teacher/lessons/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ lesson: Lesson; syncLog: SyncLogEntry | null }>(res);
}

export async function deleteLesson(
  token: string,
  id: string
): Promise<{ ok: boolean; syncLog: SyncLogEntry | null }> {
  const res = await fetch(`/api/teacher/lessons/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonResponse<{ ok: boolean; syncLog: SyncLogEntry | null }>(res);
}

export async function saveIntegrationConfig(
  token: string,
  config: Omit<IntegrationConfig, 'publicApiKey'>
): Promise<IntegrationConfig> {
  const res = await fetch('/api/teacher/integration', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(config),
  });
  const data = await parseJsonResponse<{ integration: IntegrationConfig }>(res);
  return data.integration;
}

export async function regeneratePublicApiKey(
  token: string
): Promise<IntegrationConfig> {
  const res = await fetch('/api/teacher/integration/regenerate-key', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{ integration: IntegrationConfig }>(res);
  return data.integration;
}

export async function triggerManualSync(
  token: string
): Promise<{ log: SyncLogEntry; syncLogs: SyncLogEntry[] }> {
  const res = await fetch('/api/teacher/integration/sync', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonResponse<{ log: SyncLogEntry; syncLogs: SyncLogEntry[] }>(res);
}

export async function uploadLessonVideo(
  token: string,
  file: File
): Promise<{ videoUrl: string }> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const res = await fetch('/api/teacher/upload-video', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Ext': ext,
    },
    body: file,
  });
  return parseJsonResponse<{ videoUrl: string }>(res);
}
