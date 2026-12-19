import type {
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
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erro na requisição (${res.status}).`);
  }
  return data;
}

export async function fetchWorkspace(): Promise<WorkspacePayload> {
  const res = await fetch('/api/teacher/workspace');
  return parseJsonResponse<WorkspacePayload>(res);
}

export async function updateLevelInfo(
  levelId: LevelId,
  payload: { name: string; description: string }
): Promise<LevelInfo> {
  const res = await fetch(`/api/teacher/levels/${levelId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ level: LevelInfo }>(res);
  return data.level;
}

export async function createLesson(
  payload: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ lesson: Lesson; syncLog: SyncLogEntry | null }> {
  const res = await fetch('/api/teacher/lessons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ lesson: Lesson; syncLog: SyncLogEntry | null }>(res);
}

export async function updateLesson(
  id: string,
  payload: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ lesson: Lesson; syncLog: SyncLogEntry | null }> {
  const res = await fetch(`/api/teacher/lessons/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ lesson: Lesson; syncLog: SyncLogEntry | null }>(res);
}

export async function deleteLesson(
  id: string
): Promise<{ ok: boolean; syncLog: SyncLogEntry | null }> {
  const res = await fetch(`/api/teacher/lessons/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return parseJsonResponse<{ ok: boolean; syncLog: SyncLogEntry | null }>(res);
}

export async function saveIntegrationConfig(
  config: Omit<IntegrationConfig, 'publicApiKey'>
): Promise<IntegrationConfig> {
  const res = await fetch('/api/teacher/integration', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  const data = await parseJsonResponse<{ integration: IntegrationConfig }>(res);
  return data.integration;
}

export async function regeneratePublicApiKey(): Promise<IntegrationConfig> {
  const res = await fetch('/api/teacher/integration/regenerate-key', {
    method: 'POST',
  });
  const data = await parseJsonResponse<{ integration: IntegrationConfig }>(res);
  return data.integration;
}

export async function uploadLessonVideo(
  file: File
): Promise<{ videoUrl: string }> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const res = await fetch('/api/teacher/upload-video', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Ext': ext,
    },
    body: file,
  });
  return parseJsonResponse<{ videoUrl: string }>(res);
}
