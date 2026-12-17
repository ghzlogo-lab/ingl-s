import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  HelpCircle,
  Plus,
  Save,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { uploadLessonVideo } from '../api';
import {
  LESSON_CATEGORIES,
  type Exercise,
  type ExerciseType,
  type Lesson,
  type LevelId,
  type LevelInfo,
  type VocabularyItem,
} from '../types';
import { VideoLessonPlayer } from './VideoLessonPlayer';

interface LessonEditorProps {
  authToken: string;
  levels: LevelInfo[];
  existingLesson: Lesson | null;
  defaultLevelId: LevelId;
  suggestedLessonNumber: number;
  onCancel: () => void;
  onSave: (
    payload: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt'>,
    existingId: string | null
  ) => Promise<void>;
}

const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  multiple_choice: 'Múltipla Escolha',
  fill_blank: 'Lacuna',
  translation: 'Tradução',
  open_response: 'Aberta',
};

type MobileSection = 'content' | 'exercises' | 'preview';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function LessonEditor({
  authToken,
  levels,
  existingLesson,
  defaultLevelId,
  suggestedLessonNumber,
  onCancel,
  onSave,
}: LessonEditorProps) {
  const [desktopMode, setDesktopMode] = useState<'edit' | 'preview'>('edit');
  const [mobileSection, setMobileSection] = useState<MobileSection>('content');

  const [levelId, setLevelId] = useState<LevelId>(
    existingLesson?.levelId ?? defaultLevelId
  );
  const [lessonNumber, setLessonNumber] = useState<number>(
    existingLesson?.lessonNumber ?? suggestedLessonNumber
  );
  const [category, setCategory] = useState<string>(
    existingLesson?.category || 'Gramática'
  );
  const [customCategoryMode, setCustomCategoryMode] = useState<boolean>(false);
  const [title, setTitle] = useState(existingLesson?.title ?? '');
  const [grammarTopic, setGrammarTopic] = useState(
    existingLesson?.grammarTopic ?? ''
  );
  const [summary, setSummary] = useState(existingLesson?.summary ?? '');
  const [content, setContent] = useState(existingLesson?.content ?? '');
  const [videoUrl, setVideoUrl] = useState(existingLesson?.videoUrl ?? '');
  const [durationMinutes, setDurationMinutes] = useState<number>(
    existingLesson?.durationMinutes ?? 30
  );
  const [published, setPublished] = useState<boolean>(
    existingLesson?.published ?? true
  );
  const [vocabulary, setVocabulary] = useState<VocabularyItem[]>(
    existingLesson?.vocabulary ?? []
  );
  const [exercises, setExercises] = useState<Exercise[]>(
    existingLesson?.exercises ?? []
  );

  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewAnswers, setPreviewAnswers] = useState<Record<string, string>>({});
  const [revealedResolutions, setRevealedResolutions] = useState<
    Record<string, boolean>
  >({});

  useEffect(() => {
    const initialCategory = existingLesson?.category || 'Gramática';
    setLevelId(existingLesson?.levelId ?? defaultLevelId);
    setLessonNumber(existingLesson?.lessonNumber ?? suggestedLessonNumber);
    setCategory(initialCategory);
    setCustomCategoryMode(
      !LESSON_CATEGORIES.includes(
        initialCategory as (typeof LESSON_CATEGORIES)[number]
      )
    );
    setTitle(existingLesson?.title ?? '');
    setGrammarTopic(existingLesson?.grammarTopic ?? '');
    setSummary(existingLesson?.summary ?? '');
    setContent(existingLesson?.content ?? '');
    setVideoUrl(existingLesson?.videoUrl ?? '');
    setDurationMinutes(existingLesson?.durationMinutes ?? 30);
    setPublished(existingLesson?.published ?? true);
    setVocabulary(existingLesson?.vocabulary ?? []);
    setExercises(existingLesson?.exercises ?? []);
    setDesktopMode('edit');
    setMobileSection('content');
    setError(null);
    setPreviewAnswers({});
    setRevealedResolutions({});
  }, [existingLesson, defaultLevelId, suggestedLessonNumber]);

  async function handleVideoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingVideo(true);
    try {
      const res = await uploadLessonVideo(authToken, file);
      setVideoUrl(res.videoUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao enviar o vídeo.'
      );
    } finally {
      setUploadingVideo(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function addVocabularyItem() {
    setVocabulary((prev) => [
      ...prev,
      {
        id: makeId('voc'),
        term: '',
        phonetic: '',
        translation: '',
        example: '',
      },
    ]);
  }

  function updateVocabularyItem(
    id: string,
    field: keyof VocabularyItem,
    value: string
  ) {
    setVocabulary((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  function removeVocabularyItem(id: string) {
    setVocabulary((prev) => prev.filter((item) => item.id !== id));
  }

  function addExercise() {
    setExercises((prev) => [
      ...prev,
      {
        id: makeId('ex'),
        order: prev.length + 1,
        type: 'multiple_choice',
        prompt: '',
        options: ['', '', '', ''],
        correctAnswer: '',
        resolution: '',
      },
    ]);
  }

  function updateExercise(id: string, patch: Partial<Exercise>) {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex))
    );
  }

  function moveExercise(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    const copy = [...exercises];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setExercises(copy.map((ex, idx) => ({ ...ex, order: idx + 1 })));
  }

  function removeExercise(id: string) {
    setExercises((prev) =>
      prev
        .filter((ex) => ex.id !== id)
        .map((ex, idx) => ({ ...ex, order: idx + 1 }))
    );
  }

  function updateExerciseOption(exId: string, optIndex: number, value: string) {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        const oldVal = ex.options[optIndex];
        const nextOptions = ex.options.map((opt, idx) =>
          idx === optIndex ? value : opt
        );
        const nextCorrect =
          ex.correctAnswer === oldVal ? value : ex.correctAnswer;
        return { ...ex, options: nextOptions, correctAnswer: nextCorrect };
      })
    );
  }

  function addExerciseOption(exId: string) {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId && ex.options.length < 8
          ? { ...ex, options: [...ex.options, ''] }
          : ex
      )
    );
  }

  function removeExerciseOption(exId: string, optIndex: number) {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId || ex.options.length <= 2) return ex;
        const removedVal = ex.options[optIndex];
        const nextOptions = ex.options.filter((_, idx) => idx !== optIndex);
        return {
          ...ex,
          options: nextOptions,
          correctAnswer:
            ex.correctAnswer === removedVal ? '' : ex.correctAnswer,
        };
      })
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Informe o título da aula.');
      setMobileSection('content');
      return;
    }

    for (let i = 0; i < exercises.length; i += 1) {
      const ex = exercises[i];
      if (!ex.prompt.trim()) {
        setError(`Preencha a pergunta do Exercício ${i + 1}.`);
        setMobileSection('exercises');
        return;
      }
      if (!ex.resolution.trim()) {
        setError(`Preencha a resolução do Exercício ${i + 1}.`);
        setMobileSection('exercises');
        return;
      }
    }

    setSaving(true);
    try {
      await onSave(
        {
          levelId,
          lessonNumber: Number(lessonNumber) || 1,
          category: category.trim() || 'Gramática',
          title: title.trim(),
          summary: summary.trim(),
          grammarTopic: grammarTopic.trim(),
          content: content.trim(),
          videoUrl: videoUrl.trim(),
          durationMinutes: Number(durationMinutes) || 30,
          published,
          vocabulary: vocabulary
            .filter((v) => v.term.trim() || v.translation.trim())
            .map((v) => ({
              ...v,
              term: v.term.trim(),
              phonetic: v.phonetic.trim(),
              translation: v.translation.trim(),
              example: v.example.trim(),
            })),
          exercises: exercises.map((ex, idx) => ({
            ...ex,
            order: idx + 1,
            prompt: ex.prompt.trim(),
            options:
              ex.type === 'multiple_choice'
                ? ex.options.map((o) => o.trim()).filter(Boolean)
                : [],
            correctAnswer: ex.correctAnswer.trim(),
            resolution: ex.resolution.trim(),
          })),
        },
        existingLesson?.id ?? null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar.');
    } finally {
      setSaving(false);
    }
  }

  const currentLevel = levels.find((l) => l.id === levelId);
  const showPreview = desktopMode === 'preview' || mobileSection === 'preview';

  const previewNode = (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-8 space-y-6">
      {videoUrl.trim() ? (
        <VideoLessonPlayer
          videoUrl={videoUrl}
          levelId={levelId}
          levelCode={currentLevel?.code}
          lessonNumber={lessonNumber}
          title={title || 'Aula sem título'}
          content={content}
        />
      ) : (
        <>
          <div className="border-b border-slate-200 pb-4 space-y-1">
            <p className="text-xs font-mono text-blue-700">
              Nível {levelId} ({currentLevel?.code}) · Aula{' '}
              {String(lessonNumber).padStart(2, '0')} ·{' '}
              {category.trim() || 'Gramática'}
            </p>
            <h2 className="font-display text-2xl font-semibold text-slate-900">
              {title || 'Sem título'}
            </h2>
          </div>

          {content && (
            <div className="text-sm leading-7 text-slate-700 whitespace-pre-line">
              {content}
            </div>
          )}
        </>
      )}

      {vocabulary.length > 0 && (
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
          {vocabulary.map((v) => (
            <div key={v.id} className="p-3.5 text-sm">
              <span className="font-semibold text-slate-900">{v.term}</span>{' '}
              <span className="text-slate-600">— {v.translation}</span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-4">
        <h3 className="font-display text-lg font-semibold text-slate-900">
          Exercícios ({exercises.length})
        </h3>
        {exercises.map((ex, idx) => {
          const chosen = previewAnswers[ex.id] ?? '';
          const isRevealed = Boolean(revealedResolutions[ex.id]);
          const isCorrect =
            chosen.trim().toLowerCase() === ex.correctAnswer.trim().toLowerCase();

          return (
            <div
              key={ex.id}
              className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/40"
            >
              <span className="font-mono text-xs font-medium text-blue-700 block">
                {String(idx + 1).padStart(2, '0')} · {EXERCISE_TYPE_LABELS[ex.type]}
              </span>
              <p className="text-sm font-medium text-slate-900">{ex.prompt}</p>

              {ex.type === 'multiple_choice' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ex.options.filter(Boolean).map((opt, optIdx) => (
                    <button
                      key={`${ex.id}-${optIdx}`}
                      type="button"
                      onClick={() =>
                        setPreviewAnswers((prev) => ({ ...prev, [ex.id]: opt }))
                      }
                      className={`min-h-[44px] text-left rounded-xl border px-3.5 py-2 text-sm transition-colors ${
                        chosen === opt
                          ? 'border-blue-700 bg-blue-50 text-blue-900 font-medium'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  value={chosen}
                  onChange={(e) =>
                    setPreviewAnswers((prev) => ({
                      ...prev,
                      [ex.id]: e.target.value,
                    }))
                  }
                  placeholder="Resposta..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm"
                />
              )}

              <button
                type="button"
                onClick={() =>
                  setRevealedResolutions((prev) => ({
                    ...prev,
                    [ex.id]: !prev[ex.id],
                  }))
                }
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800"
              >
                <HelpCircle className="w-4 h-4 text-blue-700" />
                <span>{isRevealed ? 'Ocultar' : 'Ver Resolução'}</span>
              </button>

              {isRevealed && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5 text-sm">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <CheckCircle2
                      className={`w-4 h-4 ${
                        chosen && isCorrect ? 'text-emerald-600' : 'text-blue-700'
                      }`}
                    />
                    <span className="text-emerald-700">
                      {ex.correctAnswer || '—'}
                    </span>
                  </div>
                  <p className="text-slate-700">{ex.resolution}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-5 sm:py-8 space-y-4 sm:space-y-6 pb-28 md:pb-10">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="hidden md:inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar</span>
          </button>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 truncate">
            {title.trim() || (existingLesson ? 'Editar Aula' : 'Nova Aula')}
          </h1>
        </div>

        <div className="hidden md:flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setDesktopMode('edit')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                desktopMode === 'edit'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              Editar
            </button>
            <button
              type="button"
              onClick={() => setDesktopMode('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                desktopMode === 'preview'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Salvar'}</span>
          </button>
        </div>
      </div>

      {/* 3-Tab Mobile Switcher */}
      <div
        role="tablist"
        aria-label="Seções"
        className="md:hidden grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-2xl"
      >
        {(
          [
            { id: 'content', label: 'Aula' },
            { id: 'exercises', label: `Exercícios (${exercises.length})` },
            { id: 'preview', label: 'Preview' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mobileSection === tab.id}
            onClick={() => setMobileSection(tab.id)}
            className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
              mobileSection === tab.id
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <div className={showPreview ? 'block' : 'hidden'}>{previewNode}</div>

      <form
        onSubmit={handleSubmit}
        className={`space-y-5 ${
          desktopMode === 'preview' ? 'md:hidden' : ''
        } ${mobileSection === 'preview' ? 'hidden md:block' : ''}`}
      >
        {/* Lesson Basics, Video & Content */}
        <section
          className={`rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4 ${
            mobileSection === 'content' ? 'block' : 'hidden md:block'
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-6">
              <label
                htmlFor="lesson-level"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Nível
              </label>
              <select
                id="lesson-level"
                value={levelId}
                onChange={(e) => setLevelId(Number(e.target.value) as LevelId)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {levels.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.name} ({lvl.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:col-span-6">
              <div>
                <label
                  htmlFor="lesson-number"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Aula Nº
                </label>
                <input
                  id="lesson-number"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={999}
                  value={lessonNumber}
                  onChange={(e) => setLessonNumber(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm font-mono tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="lesson-duration"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Minutos
                </label>
                <input
                  id="lesson-duration"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={300}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base sm:text-sm font-mono tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-5">
              <label
                htmlFor="lesson-category"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Categoria
              </label>
              <select
                id="lesson-category"
                value={customCategoryMode ? '__custom__' : category}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') {
                    setCustomCategoryMode(true);
                    if (
                      LESSON_CATEGORIES.includes(
                        category as (typeof LESSON_CATEGORIES)[number]
                      )
                    ) {
                      setCategory('');
                    }
                  } else {
                    setCustomCategoryMode(false);
                    setCategory(val);
                  }
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {LESSON_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">Outra...</option>
              </select>
              {customCategoryMode && (
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Nome da categoria"
                  className="mt-2 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              )}
            </div>

            <div className="sm:col-span-7">
              <label
                htmlFor="lesson-title"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Título da Aula *
              </label>
              <input
                id="lesson-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Verb To Be"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Video Lesson Section */}
          <div className="space-y-3 pt-1">
            <label
              htmlFor="lesson-video-url"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Video className="w-3.5 h-3.5 text-blue-700" />
              <span>Vídeo da Aula</span>
            </label>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  id="lesson-video-url"
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="Link do vídeo (YouTube, Vimeo ou MP4)"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 pr-10 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
                {videoUrl && (
                  <button
                    type="button"
                    aria-label="Remover vídeo"
                    onClick={() => setVideoUrl('')}
                    className="absolute inset-y-0 right-0 flex items-center justify-center min-w-[40px] text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/*"
                onChange={handleVideoFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingVideo}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4 text-blue-700" />
                <span>{uploadingVideo ? 'Enviando...' : 'Enviar Vídeo'}</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="lesson-content"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Texto da Aula (ao lado esquerdo do vídeo)
            </label>
            <textarea
              id="lesson-content"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Explicação e exemplos..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-base sm:text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          {/* Live Video + Left-Side Text Preview */}
          {videoUrl.trim() && (
            <div className="pt-1">
              <VideoLessonPlayer
                videoUrl={videoUrl}
                levelId={levelId}
                levelCode={currentLevel?.code}
                lessonNumber={lessonNumber}
                title={title || 'Aula sem título'}
                content={content}
              />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="lesson-grammar"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Tema (opcional)
              </label>
              <input
                id="lesson-grammar"
                type="text"
                value={grammarTopic}
                onChange={(e) => setGrammarTopic(e.target.value)}
                placeholder="Ex: Present Simple"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lesson-summary"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Resumo curto (opcional)
              </label>
              <input
                id="lesson-summary"
                type="text"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Resumo para o site"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Compact Optional Vocabulary */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">
                Vocabulário ({vocabulary.length})
              </span>
              <button
                type="button"
                onClick={addVocabularyItem}
                className="min-h-[40px] inline-flex items-center gap-1 text-xs font-medium text-blue-700"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar palavra</span>
              </button>
            </div>

            {vocabulary.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border border-slate-200 rounded-xl p-3"
              >
                <input
                  type="text"
                  value={item.term}
                  onChange={(e) =>
                    updateVocabularyItem(item.id, 'term', e.target.value)
                  }
                  placeholder="Inglês"
                  className="sm:col-span-5 min-h-[44px] rounded-lg border border-slate-300 px-3 py-1.5 text-base sm:text-sm"
                />
                <input
                  type="text"
                  value={item.translation}
                  onChange={(e) =>
                    updateVocabularyItem(item.id, 'translation', e.target.value)
                  }
                  placeholder="Tradução"
                  className="sm:col-span-6 min-h-[44px] rounded-lg border border-slate-300 px-3 py-1.5 text-base sm:text-sm"
                />
                <button
                  type="button"
                  aria-label="Remover palavra"
                  onClick={() => removeVocabularyItem(item.id)}
                  className="sm:col-span-1 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-400 hover:text-red-600 justify-self-end"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-3 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
              <span className="text-sm font-medium text-slate-900">
                Publicar no site público
              </span>
            </label>
          </div>
        </section>

        {/* Exercises & Resolutions */}
        <section
          className={`rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4 ${
            mobileSection === 'exercises' ? 'block' : 'hidden md:block'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Exercícios ({exercises.length})
            </h2>
            <button
              type="button"
              onClick={addExercise}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar</span>
            </button>
          </div>

          {exercises.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              Nenhum exercício ainda.
            </p>
          ) : (
            <div className="space-y-4">
              {exercises.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="rounded-2xl border border-slate-200 p-4 space-y-3.5 bg-slate-50/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label={`Tipo ${idx + 1}`}
                        value={ex.type}
                        onChange={(e) =>
                          updateExercise(ex.id, {
                            type: e.target.value as ExerciseType,
                            options:
                              e.target.value === 'multiple_choice' &&
                              ex.options.length === 0
                                ? ['', '', '', '']
                                : ex.options,
                          })
                        }
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-sm sm:text-xs font-medium text-slate-800"
                      >
                        {Object.entries(EXERCISE_TYPE_LABELS).map(
                          ([val, label]) => (
                            <option key={val} value={val}>
                              {label}
                            </option>
                          )
                        )}
                      </select>

                      <button
                        type="button"
                        aria-label="Subir"
                        disabled={idx === 0}
                        onClick={() => moveExercise(idx, -1)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Descer"
                        disabled={idx === exercises.length - 1}
                        onClick={() => moveExercise(idx, 1)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Excluir exercício"
                        onClick={() => removeExercise(ex.id)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Pergunta *
                    </label>
                    <textarea
                      rows={2}
                      value={ex.prompt}
                      onChange={(e) =>
                        updateExercise(ex.id, { prompt: e.target.value })
                      }
                      placeholder="Enunciado do exercício..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm"
                    />
                  </div>

                  {ex.type === 'multiple_choice' ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-600">
                          Opções (marque a certa)
                        </span>
                        {ex.options.length < 8 && (
                          <button
                            type="button"
                            onClick={() => addExerciseOption(ex.id)}
                            className="min-h-[36px] text-xs font-medium text-blue-700"
                          >
                            + Opção
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {ex.options.map((opt, optIdx) => {
                          const isSelected =
                            opt.trim().length > 0 && ex.correctAnswer === opt;
                          return (
                            <div
                              key={`${ex.id}-opt-${optIdx}`}
                              className="flex items-center gap-1"
                            >
                              <label className="min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer shrink-0">
                                <input
                                  type="radio"
                                  name={`correct-${ex.id}`}
                                  checked={isSelected}
                                  onChange={() =>
                                    updateExercise(ex.id, { correctAnswer: opt })
                                  }
                                  className="h-5 w-5 text-blue-700 border-slate-300"
                                />
                              </label>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) =>
                                  updateExerciseOption(
                                    ex.id,
                                    optIdx,
                                    e.target.value
                                  )
                                }
                                placeholder={`Opção ${String.fromCharCode(
                                  65 + optIdx
                                )}`}
                                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
                              />
                              {ex.options.length > 2 && (
                                <button
                                  type="button"
                                  aria-label="Remover opção"
                                  onClick={() =>
                                    removeExerciseOption(ex.id, optIdx)
                                  }
                                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-400 hover:text-red-600 shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Resposta Correta
                      </label>
                      <input
                        type="text"
                        value={ex.correctAnswer}
                        onChange={(e) =>
                          updateExercise(ex.id, {
                            correctAnswer: e.target.value,
                          })
                        }
                        placeholder="Gabarito..."
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Resolução *
                    </label>
                    <textarea
                      rows={2}
                      value={ex.resolution}
                      onChange={(e) =>
                        updateExercise(ex.id, { resolution: e.target.value })
                      }
                      placeholder="Explicação da resposta..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="hidden md:flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Salvar Aula'}</span>
          </button>
        </div>
      </form>

      {/* Mobile Bottom Save Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="h-12 px-4 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 whitespace-nowrap shrink-0"
        >
          Voltar
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving}
          className="flex-1 h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Salvando...' : 'Salvar Aula'}</span>
        </button>
      </div>
    </div>
  );
}
