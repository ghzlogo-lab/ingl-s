import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  hashPin,
  issueSessionToken,
  revokeSessionToken,
  validateSafeWebhookUrl,
  verifyPlaintextConstantTime,
  verifyScryptPin,
  verifySessionToken,
} from './server/security.ts';
import type { SessionPayload } from './server/security.ts';
import {
  isValidLevelId,
  mutateDb,
  readDb,
  sanitizeLessonSort,
} from './server/store.ts';
import { LESSON_CATEGORIES } from './src/types.ts';
import type {
  Exercise,
  ExerciseType,
  Lesson,
  LevelId,
  SyncLogEntry,
  VocabularyItem,
} from './src/types.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

interface AuthenticatedRequest extends Request {
  teacherSession?: SessionPayload;
}

const VALID_EXERCISE_TYPES = new Set<ExerciseType>([
  'multiple_choice',
  'fill_blank',
  'translation',
  'open_response',
]);

// Simple in-memory rate limiter for PIN login/claim attempts
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const maxAttempts = 12;

  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    next();
    return;
  }

  if (entry.count >= maxAttempts) {
    res.status(429).json({
      error: 'Muitas tentativas de PIN. Aguarde alguns minutos antes de tentar novamente.',
    });
    return;
  }

  entry.count += 1;
  next();
}

function getEnvPin(): string | null {
  const val = process.env.TEACHER_PIN?.trim();
  return val && val.length > 0 ? val : null;
}

function requireTeacherAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.header('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    res.status(401).json({ error: 'Sessão não autenticada. Insira o PIN do professor.' });
    return;
  }
  const session = verifySessionToken(match[1].trim());
  if (!session) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Insira o PIN novamente.' });
    return;
  }
  req.teacherSession = session;
  next();
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeVocabulary(raw: unknown): VocabularyItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 40).map((item) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      id: clampString(obj.id, 64) || crypto.randomUUID(),
      term: clampString(obj.term, 140),
      phonetic: clampString(obj.phonetic, 120),
      translation: clampString(obj.translation, 200),
      example: clampString(obj.example, 400),
    };
  }).filter((v) => v.term.length > 0 || v.translation.length > 0);
}

function sanitizeExercises(raw: unknown): Exercise[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 50).map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawType = typeof obj.type === 'string' ? obj.type : 'multiple_choice';
    const type: ExerciseType = VALID_EXERCISE_TYPES.has(rawType as ExerciseType)
      ? (rawType as ExerciseType)
      : 'multiple_choice';
    const options = Array.isArray(obj.options)
      ? obj.options
          .slice(0, 10)
          .map((opt) => clampString(opt, 240))
          .filter((opt) => opt.length > 0)
      : [];
    return {
      id: clampString(obj.id, 64) || crypto.randomUUID(),
      order:
        typeof obj.order === 'number' && Number.isFinite(obj.order) && obj.order > 0
          ? Math.floor(obj.order)
          : idx + 1,
      type,
      prompt: clampString(obj.prompt, 2000),
      options: type === 'multiple_choice' ? options : [],
      correctAnswer: clampString(obj.correctAnswer, 1000),
      resolution: clampString(obj.resolution, 4000),
    };
  }).filter((ex) => ex.prompt.length > 0);
}

function sanitizeVideoUrl(raw: unknown): { ok: true; value: string } | { ok: false } {
  if (typeof raw !== 'string') return { ok: true, value: '' };
  const trimmed = raw.trim().slice(0, 1000);
  if (!trimmed) return { ok: true, value: '' };
  if (/^\/api\/media\/[a-zA-Z0-9_-]+\.(mp4|webm|mov|m4v|ogv)$/.test(trimmed)) {
    return { ok: true, value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { ok: true, value: parsed.toString() };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

function formatPublicLesson(lesson: Lesson, includeResolutions: boolean) {
  return {
    id: lesson.id,
    levelId: lesson.levelId,
    lessonNumber: lesson.lessonNumber,
    category: lesson.category || 'Gramática',
    title: lesson.title,
    summary: lesson.summary,
    grammarTopic: lesson.grammarTopic,
    content: lesson.content,
    videoUrl: lesson.videoUrl || '',
    durationMinutes: lesson.durationMinutes,
    vocabulary: lesson.vocabulary,
    exercises: lesson.exercises.map((ex) => ({
      id: ex.id,
      order: ex.order,
      type: ex.type,
      prompt: ex.prompt,
      options: ex.options,
      ...(includeResolutions
        ? {
            correctAnswer: ex.correctAnswer,
            resolution: ex.resolution,
          }
        : {}),
    })),
    updatedAt: lesson.updatedAt,
  };
}

async function dispatchWebhookSync(
  event: SyncLogEntry['event']
): Promise<SyncLogEntry | null> {
  const db = readDb();
  const targetUrl = db.integration.webhookUrl.trim();
  if (!targetUrl) return null;

  const check = await validateSafeWebhookUrl(targetUrl);
  if (!check.valid) {
    const failedLog: SyncLogEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      event,
      targetUrl,
      status: 'error',
      httpStatus: null,
      message: check.reason,
    };
    await mutateDb((draft) => {
      draft.syncLogs = [failedLog, ...draft.syncLogs].slice(0, 40);
    });
    return failedLog;
  }

  const publishedLessons = sanitizeLessonSort(
    db.lessons.filter((l) => l.published)
  ).map((l) => formatPublicLesson(l, true));

  const payload = {
    event,
    timestamp: new Date().toISOString(),
    levels: db.levels,
    lessons: publishedLessons,
  };
  const bodyString = JSON.stringify(payload);
  const signature = db.integration.webhookSecret
    ? crypto
        .createHmac('sha256', db.integration.webhookSecret)
        .update(bodyString)
        .digest('hex')
    : '';

  let logEntry: SyncLogEntry;
  try {
    const response = await fetch(check.url.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Lexicon-Event': event,
        ...(db.integration.webhookSecret
          ? {
              'X-Webhook-Secret': db.integration.webhookSecret,
              'X-Lexicon-Signature': `sha256=${signature}`,
            }
          : {}),
      },
      body: bodyString,
      signal: AbortSignal.timeout(6000),
    });

    logEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      event,
      targetUrl: check.url.toString(),
      status: response.ok ? 'success' : 'error',
      httpStatus: response.status,
      message: response.ok
        ? `Enviado com sucesso (${publishedLessons.length} aulas publicadas).`
        : `O site público respondeu com HTTP ${response.status}.`,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Falha de conexão com o site público.';
    logEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      event,
      targetUrl: check.url.toString(),
      status: 'error',
      httpStatus: null,
      message,
    };
  }

  await mutateDb((draft) => {
    draft.syncLogs = [logEntry, ...draft.syncLogs].slice(0, 40);
  });
  return logEntry;
}

// ============================================================================
// AUTHENTICATION ROUTES (No wildcard CORS)
// ============================================================================

app.get('/api/auth/status', (_req, res) => {
  const envPin = getEnvPin();
  if (envPin) {
    res.json({ configured: true, source: 'env' });
    return;
  }
  const db = readDb();
  if (db.auth.pinHash) {
    res.json({ configured: true, source: 'claimed' });
    return;
  }
  res.json({ configured: false, source: 'unconfigured' });
});

app.post('/api/auth/claim-pin', checkAuthRateLimit, async (req, res) => {
  if (getEnvPin()) {
    res.status(409).json({
      error: 'O PIN já está configurado via variável de ambiente do servidor.',
    });
    return;
  }

  const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
  if (pin.length < 6 || pin.length > 128) {
    res.status(400).json({
      error: 'O PIN deve ter entre 6 e 128 caracteres.',
    });
    return;
  }

  try {
    const claimed = await mutateDb((draft) => {
      if (draft.auth.pinHash) {
        return false;
      }
      draft.auth.pinHash = hashPin(pin);
      draft.auth.claimedAt = new Date().toISOString();
      return true;
    });

    if (!claimed) {
      res.status(409).json({
        error: 'O PIN do professor já foi configurado anteriormente.',
      });
      return;
    }

    const session = issueSessionToken();
    res.status(201).json(session);
  } catch {
    res.status(500).json({ error: 'Não foi possível salvar o PIN.' });
  }
});

app.post('/api/auth/login', checkAuthRateLimit, (req, res) => {
  const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
  if (!pin || pin.length > 128) {
    res.status(400).json({ error: 'Informe o PIN de acesso.' });
    return;
  }

  const envPin = getEnvPin();
  if (envPin) {
    if (!verifyPlaintextConstantTime(pin, envPin)) {
      res.status(401).json({ error: 'PIN incorreto. Verifique e tente novamente.' });
      return;
    }
    res.json(issueSessionToken());
    return;
  }

  const db = readDb();
  if (!db.auth.pinHash) {
    res.status(400).json({ error: 'PIN inicial ainda não configurado.' });
    return;
  }

  if (!verifyScryptPin(pin, db.auth.pinHash)) {
    res.status(401).json({ error: 'PIN incorreto. Verifique e tente novamente.' });
    return;
  }

  res.json(issueSessionToken());
});

app.post('/api/auth/logout', requireTeacherAuth, (req: AuthenticatedRequest, res) => {
  if (req.teacherSession) {
    revokeSessionToken(req.teacherSession.jti);
  }
  res.json({ ok: true });
});

app.post(
  '/api/auth/change-pin',
  requireTeacherAuth,
  checkAuthRateLimit,
  async (req, res) => {
    if (getEnvPin()) {
      res.status(400).json({
        error:
          'O PIN é gerenciado pela variável TEACHER_PIN nas configurações do ambiente.',
      });
      return;
    }

    const currentPin =
      typeof req.body?.currentPin === 'string' ? req.body.currentPin : '';
    const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin : '';

    if (newPin.length < 6 || newPin.length > 128) {
      res.status(400).json({
        error: 'O novo PIN deve ter entre 6 e 128 caracteres.',
      });
      return;
    }

    const db = readDb();
    if (!db.auth.pinHash || !verifyScryptPin(currentPin, db.auth.pinHash)) {
      res.status(401).json({ error: 'O PIN atual informado está incorreto.' });
      return;
    }

    await mutateDb((draft) => {
      draft.auth.pinHash = hashPin(newPin);
      draft.auth.claimedAt = new Date().toISOString();
    });

    res.json({ ok: true });
  }
);

// ============================================================================
// TEACHER PROTECTED ROUTES (/api/teacher/*)
// ============================================================================

app.get('/api/teacher/workspace', requireTeacherAuth, (_req, res) => {
  const db = readDb();
  res.json({
    levels: db.levels,
    lessons: sanitizeLessonSort(db.lessons),
    integration: db.integration,
    syncLogs: db.syncLogs,
    authSource: getEnvPin() ? 'env' : 'claimed',
  });
});

app.put('/api/teacher/levels/:id', requireTeacherAuth, async (req, res) => {
  const rawId = Number(req.params.id);
  if (!isValidLevelId(rawId)) {
    res.status(400).json({ error: 'Nível inválido. Deve estar entre 1 e 6.' });
    return;
  }

  const name = clampString(req.body?.name, 80);
  const description = clampString(req.body?.description, 400);
  if (!name) {
    res.status(400).json({ error: 'O nome do nível é obrigatório.' });
    return;
  }

  const updated = await mutateDb((draft) => {
    const target = draft.levels.find((l) => l.id === rawId);
    if (!target) return null;
    target.name = name;
    target.description = description;
    return target;
  });

  if (!updated) {
    res.status(404).json({ error: 'Nível não encontrado.' });
    return;
  }

  res.json({ level: updated });
});

app.post('/api/teacher/lessons', requireTeacherAuth, async (req, res) => {
  const rawLevelId = Number(req.body?.levelId);
  if (!isValidLevelId(rawLevelId)) {
    res.status(400).json({ error: 'Selecione um nível válido de 1 a 6.' });
    return;
  }

  const title = clampString(req.body?.title, 180);
  if (!title) {
    res.status(400).json({ error: 'O título da aula é obrigatório.' });
    return;
  }

  const videoCheck = sanitizeVideoUrl(req.body?.videoUrl);
  if (!videoCheck.ok) {
    res.status(400).json({ error: 'Link do vídeo inválido. Use http:// ou https://.' });
    return;
  }

  const now = new Date().toISOString();
  const lessonNumberRaw = Number(req.body?.lessonNumber);
  const durationRaw = Number(req.body?.durationMinutes);

  const created = await mutateDb((draft) => {
    const levelLessons = draft.lessons.filter((l) => l.levelId === rawLevelId);
    const nextNumber =
      Number.isFinite(lessonNumberRaw) && lessonNumberRaw > 0
        ? Math.floor(lessonNumberRaw)
        : levelLessons.reduce((max, l) => Math.max(max, l.lessonNumber), 0) + 1;

    const lesson: Lesson = {
      id: `lesson-${crypto.randomUUID().slice(0, 8)}`,
      levelId: rawLevelId as LevelId,
      lessonNumber: nextNumber,
      category: clampString(req.body?.category, 80) || 'Gramática',
      title,
      summary: clampString(req.body?.summary, 500),
      grammarTopic: clampString(req.body?.grammarTopic, 160),
      content: clampString(req.body?.content, 20000),
      videoUrl: videoCheck.value,
      durationMinutes:
        Number.isFinite(durationRaw) && durationRaw >= 5 && durationRaw <= 300
          ? Math.floor(durationRaw)
          : 30,
      published: Boolean(req.body?.published),
      vocabulary: sanitizeVocabulary(req.body?.vocabulary),
      exercises: sanitizeExercises(req.body?.exercises),
      createdAt: now,
      updatedAt: now,
    };

    draft.lessons.push(lesson);
    draft.lessons = sanitizeLessonSort(draft.lessons);
    return lesson;
  });

  const dbAfter = readDb();
  let syncLog: SyncLogEntry | null = null;
  if (
    created.published &&
    dbAfter.integration.autoPushOnSave &&
    dbAfter.integration.webhookUrl.trim()
  ) {
    syncLog = await dispatchWebhookSync('lesson.created');
  }

  res.status(201).json({ lesson: created, syncLog });
});

app.put('/api/teacher/lessons/:id', requireTeacherAuth, async (req, res) => {
  const id = clampString(req.params.id, 80);
  if (!id) {
    res.status(400).json({ error: 'ID da aula inválido.' });
    return;
  }

  const rawLevelId = Number(req.body?.levelId);
  if (!isValidLevelId(rawLevelId)) {
    res.status(400).json({ error: 'Nível inválido. Deve estar entre 1 e 6.' });
    return;
  }

  const title = clampString(req.body?.title, 180);
  if (!title) {
    res.status(400).json({ error: 'O título da aula é obrigatório.' });
    return;
  }

  const videoCheck = sanitizeVideoUrl(req.body?.videoUrl);
  if (!videoCheck.ok) {
    res.status(400).json({ error: 'Link do vídeo inválido. Use http:// ou https://.' });
    return;
  }

  const lessonNumberRaw = Number(req.body?.lessonNumber);
  const durationRaw = Number(req.body?.durationMinutes);

  const updated = await mutateDb((draft) => {
    const idx = draft.lessons.findIndex((l) => l.id === id);
    if (idx === -1) return null;
    const prev = draft.lessons[idx];
    const next: Lesson = {
      ...prev,
      levelId: rawLevelId as LevelId,
      lessonNumber:
        Number.isFinite(lessonNumberRaw) && lessonNumberRaw > 0
          ? Math.floor(lessonNumberRaw)
          : prev.lessonNumber,
      category: clampString(req.body?.category, 80) || prev.category || 'Gramática',
      title,
      summary: clampString(req.body?.summary, 500),
      grammarTopic: clampString(req.body?.grammarTopic, 160),
      content: clampString(req.body?.content, 20000),
      videoUrl: videoCheck.value,
      durationMinutes:
        Number.isFinite(durationRaw) && durationRaw >= 5 && durationRaw <= 300
          ? Math.floor(durationRaw)
          : prev.durationMinutes,
      published: Boolean(req.body?.published),
      vocabulary: sanitizeVocabulary(req.body?.vocabulary),
      exercises: sanitizeExercises(req.body?.exercises),
      updatedAt: new Date().toISOString(),
    };
    draft.lessons[idx] = next;
    draft.lessons = sanitizeLessonSort(draft.lessons);
    return next;
  });

  if (!updated) {
    res.status(404).json({ error: 'Aula não encontrada.' });
    return;
  }

  const dbAfter = readDb();
  let syncLog: SyncLogEntry | null = null;
  if (dbAfter.integration.autoPushOnSave && dbAfter.integration.webhookUrl.trim()) {
    syncLog = await dispatchWebhookSync('lesson.updated');
  }

  res.json({ lesson: updated, syncLog });
});

app.delete('/api/teacher/lessons/:id', requireTeacherAuth, async (req, res) => {
  const id = clampString(req.params.id, 80);
  const removed = await mutateDb((draft) => {
    const idx = draft.lessons.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    draft.lessons.splice(idx, 1);
    return true;
  });

  if (!removed) {
    res.status(404).json({ error: 'Aula não encontrada.' });
    return;
  }

  const dbAfter = readDb();
  let syncLog: SyncLogEntry | null = null;
  if (dbAfter.integration.autoPushOnSave && dbAfter.integration.webhookUrl.trim()) {
    syncLog = await dispatchWebhookSync('lesson.deleted');
  }

  res.json({ ok: true, syncLog });
});

const MIME_TO_VIDEO_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/ogg': 'ogv',
};

const VIDEO_EXT_TO_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/mp4',
  ogv: 'video/ogg',
};

app.post(
  '/api/teacher/upload-video',
  requireTeacherAuth,
  express.raw({ type: '*/*', limit: '150mb' }),
  (req, res) => {
    const contentType = (req.header('Content-Type') || '').split(';')[0].trim().toLowerCase();
    const headerExt = (req.header('X-File-Ext') || '').trim().toLowerCase().replace(/^\./, '');
    const ext =
      MIME_TO_VIDEO_EXT[contentType] ||
      (headerExt in VIDEO_EXT_TO_MIME ? headerExt : '');

    if (!ext) {
      res.status(400).json({
        error: 'Formato não suportado. Envie um vídeo MP4, WebM ou MOV.',
      });
      return;
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ error: 'Arquivo de vídeo vazio.' });
      return;
    }

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filename = `video-${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Caminho inválido.' });
      return;
    }

    fs.writeFileSync(targetPath, req.body);
    res.status(201).json({ videoUrl: `/api/media/${filename}` });
  }
);

app.get('/api/media/:filename', (req, res) => {
  const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
  const match = /^[a-zA-Z0-9_-]+\.(mp4|webm|mov|m4v|ogv)$/.exec(filename);
  if (!match) {
    res.status(404).end();
    return;
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, filename);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
    res.status(404).end();
    return;
  }

  const db = readDb();
  const configuredOrigin = db.integration.allowedOrigin.trim() || '*';
  res.setHeader('Access-Control-Allow-Origin', configuredOrigin);
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const ext = match[1];
  const contentType = VIDEO_EXT_TO_MIME[ext] || 'video/mp4';
  const stat = fs.statSync(resolvedPath);
  const fileSize = stat.size;
  const range = req.header('Range');

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = Number.parseInt(parts[0], 10);
    const end = parts[1] ? Number.parseInt(parts[1], 10) : fileSize - 1;
    if (Number.isNaN(start) || start < 0 || start >= fileSize || end >= fileSize || end < start) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
      return;
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });
    fs.createReadStream(resolvedPath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Length': fileSize,
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
  });
  fs.createReadStream(resolvedPath).pipe(res);
});

app.put('/api/teacher/integration', requireTeacherAuth, async (req, res) => {
  const webhookUrl = clampString(req.body?.webhookUrl, 500);
  if (webhookUrl) {
    const check = await validateSafeWebhookUrl(webhookUrl);
    if (!check.valid) {
      res.status(400).json({ error: check.reason });
      return;
    }
  }

  const allowedOrigin = clampString(req.body?.allowedOrigin, 240) || '*';
  const webhookSecret = clampString(req.body?.webhookSecret, 200);
  const publicApiKeyEnabled = Boolean(req.body?.publicApiKeyEnabled);
  const autoPushOnSave = Boolean(req.body?.autoPushOnSave);

  const updated = await mutateDb((draft) => {
    draft.integration = {
      ...draft.integration,
      publicApiKeyEnabled,
      allowedOrigin,
      webhookUrl,
      webhookSecret,
      autoPushOnSave,
    };
    return draft.integration;
  });

  res.json({ integration: updated });
});

app.post(
  '/api/teacher/integration/regenerate-key',
  requireTeacherAuth,
  async (_req, res) => {
    const newKey = `lex_${crypto.randomBytes(18).toString('hex')}`;
    const updated = await mutateDb((draft) => {
      draft.integration.publicApiKey = newKey;
      return draft.integration;
    });
    res.json({ integration: updated });
  }
);

app.post('/api/teacher/integration/sync', requireTeacherAuth, async (_req, res) => {
  const db = readDb();
  if (!db.integration.webhookUrl.trim()) {
    res.status(400).json({
      error: 'Configure a URL do webhook do seu site público antes de sincronizar.',
    });
    return;
  }
  const log = await dispatchWebhookSync('manual.sync');
  res.json({ log, syncLogs: readDb().syncLogs });
});

// ============================================================================
// PUBLIC COURSE API ROUTES (/api/public/*) — CORS-enabled for external site
// ============================================================================

app.use('/api/public', (req, res, next) => {
  const db = readDb();
  const configuredOrigin = db.integration.allowedOrigin.trim() || '*';
  const requestOrigin = req.header('Origin');

  if (configuredOrigin === '*') {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (requestOrigin && requestOrigin === configuredOrigin) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', configuredOrigin);
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-API-Key, Authorization'
  );

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

function verifyPublicApiAccess(req: Request, res: Response, next: NextFunction): void {
  const db = readDb();
  if (!db.integration.publicApiKeyEnabled) {
    next();
    return;
  }
  const headerKey = req.header('X-API-Key')?.trim() || '';
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(req.header('Authorization') || '');
  const queryKey =
    typeof req.query.apiKey === 'string'
      ? req.query.apiKey.trim()
      : typeof req.query.key === 'string'
        ? req.query.key.trim()
        : '';
  const supplied =
    headerKey || (bearerMatch ? bearerMatch[1].trim() : '') || queryKey;

  if (
    !supplied ||
    !verifyPlaintextConstantTime(supplied, db.integration.publicApiKey)
  ) {
    res.status(401).json({
      error: 'Chave de API pública inválida ou ausente.',
    });
    return;
  }
  next();
}

app.get('/api/public/course', verifyPublicApiAccess, (req, res) => {
  const db = readDb();
  const includeResolutions = req.query.includeResolutions !== 'false';
  const levelFilterRaw = req.query.level ? Number(req.query.level) : null;
  const categoryFilter =
    typeof req.query.category === 'string' ? req.query.category.trim() : '';

  let published = sanitizeLessonSort(db.lessons.filter((l) => l.published));
  if (levelFilterRaw !== null) {
    if (!isValidLevelId(levelFilterRaw)) {
      res.status(400).json({ error: 'Parâmetro level deve ser entre 1 e 6.' });
      return;
    }
    published = published.filter((l) => l.levelId === levelFilterRaw);
  }
  if (categoryFilter) {
    published = published.filter(
      (l) => (l.category || 'Gramática').toLowerCase() === categoryFilter.toLowerCase()
    );
  }

  const levelsWithCounts = db.levels.map((lvl) => {
    const lvlLessons = db.lessons.filter((l) => l.published && l.levelId === lvl.id);
    return {
      ...lvl,
      lessonCount: lvlLessons.length,
      exerciseCount: lvlLessons.reduce((sum, l) => sum + l.exercises.length, 0),
    };
  });

  const allCategories = Array.from(
    new Set([
      ...LESSON_CATEGORIES,
      ...db.lessons
        .filter((l) => l.published && l.category)
        .map((l) => l.category),
    ])
  );

  res.json({
    course: 'Lexicon English Course',
    updatedAt: new Date().toISOString(),
    totalLevels: levelsWithCounts.length,
    totalLessons: published.length,
    categories: allCategories,
    levels: levelsWithCounts,
    lessons: published.map((l) => formatPublicLesson(l, includeResolutions)),
  });
});

app.get('/api/public/categories', verifyPublicApiAccess, (_req, res) => {
  const db = readDb();
  const published = db.lessons.filter((l) => l.published);
  const allCategories = Array.from(
    new Set([
      ...LESSON_CATEGORIES,
      ...published.map((l) => l.category).filter(Boolean),
    ])
  );
  res.json({
    categories: allCategories.map((name) => ({
      name,
      lessonCount: published.filter((l) => (l.category || 'Gramática') === name).length,
    })),
  });
});

app.get('/api/public/levels', verifyPublicApiAccess, (_req, res) => {
  const db = readDb();
  const levels = db.levels.map((lvl) => {
    const lvlLessons = db.lessons.filter((l) => l.published && l.levelId === lvl.id);
    return {
      ...lvl,
      lessonCount: lvlLessons.length,
      exerciseCount: lvlLessons.reduce((sum, l) => sum + l.exercises.length, 0),
    };
  });
  res.json({ levels });
});

app.get(
  '/api/public/levels/:levelId/lessons',
  verifyPublicApiAccess,
  (req, res) => {
    const levelId = Number(req.params.levelId);
    if (!isValidLevelId(levelId)) {
      res.status(400).json({ error: 'Nível deve estar entre 1 e 6.' });
      return;
    }
    const includeResolutions = req.query.includeResolutions !== 'false';
    const db = readDb();
    const level = db.levels.find((l) => l.id === levelId);
    const lessons = sanitizeLessonSort(
      db.lessons.filter((l) => l.published && l.levelId === levelId)
    ).map((l) => formatPublicLesson(l, includeResolutions));

    res.json({ level, lessons });
  }
);

app.get('/api/public/lessons/:id', verifyPublicApiAccess, (req, res) => {
  const id = clampString(req.params.id, 80);
  const includeResolutions = req.query.includeResolutions !== 'false';
  const db = readDb();
  const lesson = db.lessons.find((l) => l.id === id && l.published);
  if (!lesson) {
    res.status(404).json({ error: 'Aula pública não encontrada.' });
    return;
  }
  const level = db.levels.find((l) => l.id === lesson.levelId);
  res.json({
    level,
    lesson: formatPublicLesson(lesson, includeResolutions),
  });
});

// ============================================================================
// VITE / STATIC SPA SERVING
// ============================================================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lexicon Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
