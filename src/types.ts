export type LevelId = 1 | 2 | 3 | 4 | 5 | 6;

export interface LevelInfo {
  id: LevelId;
  code: string;
  name: string;
  cefrTitle: string;
  description: string;
}

export type ExerciseType =
  | 'multiple_choice'
  | 'fill_blank'
  | 'translation'
  | 'open_response';

export interface VocabularyItem {
  id: string;
  term: string;
  phonetic: string;
  translation: string;
  example: string;
}

export interface Exercise {
  id: string;
  order: number;
  type: ExerciseType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  resolution: string;
}

export const LESSON_CATEGORIES = [
  'Gramática',
  'Vocabulário',
  'Conversação',
  'Listening',
  'Leitura',
  'Escrita',
  'Pronúncia',
  'Phrasal Verbs & Expressões',
  'Inglês para Negócios',
  'Inglês para Viagens',
  'Preparatório e Exames',
  'Cultura e Cotidiano',
] as const;

export interface Lesson {
  id: string;
  levelId: LevelId;
  lessonNumber: number;
  category: string;
  title: string;
  summary: string;
  grammarTopic: string;
  content: string;
  videoUrl: string;
  durationMinutes: number;
  published: boolean;
  vocabulary: VocabularyItem[];
  exercises: Exercise[];
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationConfig {
  publicApiKeyEnabled: boolean;
  publicApiKey: string;
  allowedOrigin: string;
  webhookUrl: string;
  webhookSecret: string;
  autoPushOnSave: boolean;
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  event: 'lesson.created' | 'lesson.updated' | 'lesson.deleted' | 'manual.sync';
  targetUrl: string;
  status: 'success' | 'error';
  httpStatus: number | null;
  message: string;
}

export interface AuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
}
