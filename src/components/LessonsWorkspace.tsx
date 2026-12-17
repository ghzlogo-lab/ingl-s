import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Edit3,
  FileEdit,
  Globe,
  Lock,
  Plus,
  Search,
  Trash2,
  Video,
} from 'lucide-react';
import { LESSON_CATEGORIES, type Lesson, type LevelId, type LevelInfo } from '../types';

interface LessonsWorkspaceProps {
  levels: LevelInfo[];
  lessons: Lesson[];
  selectedLevel: LevelId | 'all';
  onSelectLevel: (level: LevelId | 'all') => void;
  onEditLesson: (lesson: Lesson) => void;
  onCreateLessonInLevel: (levelId: LevelId) => void;
  onTogglePublish: (lesson: Lesson) => Promise<void>;
  onDeleteLesson: (id: string) => Promise<void>;
  onSaveLevel: (
    levelId: LevelId,
    payload: { name: string; description: string }
  ) => Promise<void>;
  onLockSession: () => void;
}

type StatusFilter = 'all' | 'published' | 'draft';

export function LessonsWorkspace({
  levels,
  lessons,
  selectedLevel,
  onSelectLevel,
  onEditLesson,
  onCreateLessonInLevel,
  onTogglePublish,
  onDeleteLesson,
  onLockSession,
}: LessonsWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyLessonId, setBusyLessonId] = useState<string | null>(null);

  const allCategories = useMemo(() => {
    const custom = lessons
      .map((l) => l.category?.trim())
      .filter((c): c is string => Boolean(c));
    return Array.from(new Set([...LESSON_CATEGORIES, ...custom]));
  }, [lessons]);

  const levelMap = useMemo(() => {
    const map = new Map<LevelId, LevelInfo>();
    for (const lvl of levels) {
      map.set(lvl.id, lvl);
    }
    return map;
  }, [levels]);

  const countsByLevel = useMemo(() => {
    const counts = new Map<LevelId, number>();
    for (const lvl of levels) counts.set(lvl.id, 0);
    for (const lesson of lessons) {
      counts.set(lesson.levelId, (counts.get(lesson.levelId) ?? 0) + 1);
    }
    return counts;
  }, [levels, lessons]);

  const activeLevelInfo =
    selectedLevel === 'all' ? null : (levelMap.get(selectedLevel) ?? null);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lessons.filter((lesson) => {
      if (selectedLevel !== 'all' && lesson.levelId !== selectedLevel) {
        return false;
      }
      const lessonCategory = lesson.category || 'Gramática';
      if (selectedCategory !== 'all' && lessonCategory !== selectedCategory) {
        return false;
      }
      if (statusFilter === 'published' && !lesson.published) return false;
      if (statusFilter === 'draft' && lesson.published) return false;
      if (!q) return true;
      return (
        lesson.title.toLowerCase().includes(q) ||
        lessonCategory.toLowerCase().includes(q) ||
        lesson.grammarTopic.toLowerCase().includes(q)
      );
    });
  }, [lessons, selectedLevel, selectedCategory, statusFilter, searchQuery]);

  async function handleToggle(lesson: Lesson) {
    setBusyLessonId(lesson.id);
    try {
      await onTogglePublish(lesson);
    } finally {
      setBusyLessonId(null);
    }
  }

  async function handleConfirmDelete(id: string) {
    setBusyLessonId(id);
    try {
      await onDeleteLesson(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyLessonId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 sm:py-8 space-y-4 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
          {activeLevelInfo ? activeLevelInfo.name : 'Aulas'}
        </h1>
        <button
          type="button"
          onClick={onLockSession}
          className="hidden md:inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Lock className="w-4 h-4 text-slate-500" />
          <span>Bloquear</span>
        </button>
      </div>

      {/* 6-Level Horizontal Touch Scroller */}
      <div
        role="tablist"
        aria-label="Níveis"
        className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl overflow-x-auto snap-x no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedLevel === 'all'}
          onClick={() => onSelectLevel('all')}
          className={`min-h-[44px] snap-start px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
            selectedLevel === 'all'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600'
          }`}
        >
          Todos ({lessons.length})
        </button>
        {levels.map((lvl) => {
          const isSelected = selectedLevel === lvl.id;
          const count = countsByLevel.get(lvl.id) ?? 0;
          return (
            <button
              key={lvl.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectLevel(lvl.id)}
              className={`min-h-[44px] snap-start px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                isSelected
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {lvl.id} · {lvl.code} ({count})
            </button>
          );
        })}
      </div>

      {/* Category Filter Scroller (Todas + all categories) */}
      <div
        role="tablist"
        aria-label="Categorias"
        className="flex items-center gap-1.5 overflow-x-auto snap-x no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === 'all'}
          onClick={() => setSelectedCategory('all')}
          className={`min-h-[40px] snap-start px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
            selectedCategory === 'all'
              ? 'border-blue-700 bg-blue-700 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          Todas
        </button>
        {allCategories.map((cat) => {
          const isSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[40px] snap-start px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                isSelected
                  ? 'border-blue-700 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Search & Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar aula..."
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full md:w-auto">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'published', label: 'No site' },
              { id: 'draft', label: 'Rascunhos' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lessons List */}
      {filteredLessons.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <BookOpen className="w-6 h-6 text-slate-400 mx-auto mb-3" />
          <p className="font-medium text-slate-800">Nenhuma aula aqui</p>
          <button
            type="button"
            onClick={() =>
              onCreateLessonInLevel(selectedLevel === 'all' ? 1 : selectedLevel)
            }
            className="mt-4 min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 active:scale-[0.98] transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Aula</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-200">
          {filteredLessons.map((lesson) => {
            const lvl = levelMap.get(lesson.levelId);
            const isDeleting = confirmDeleteId === lesson.id;
            const isBusy = busyLessonId === lesson.id;

            return (
              <article
                key={lesson.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onEditLesson(lesson)}
                  className="text-left min-w-0 flex-1 space-y-1 group focus-visible:outline-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-blue-700 tabular-nums">
                      Nível {lesson.levelId} ({lvl?.code ?? ''}) · Aula{' '}
                      {String(lesson.lessonNumber).padStart(2, '0')} ·{' '}
                      {lesson.category || 'Gramática'}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 lg:hidden shrink-0" />
                  </div>

                  <h2 className="font-display text-lg font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                    {lesson.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    {lesson.videoUrl && (
                      <>
                        <span className="inline-flex items-center gap-1 font-medium text-blue-700">
                          <Video className="w-3.5 h-3.5" />
                          <span>Vídeo</span>
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="tabular-nums">
                      {lesson.exercises.length}{' '}
                      {lesson.exercises.length === 1 ? 'exercício' : 'exercícios'}
                    </span>
                    <span aria-hidden="true">·</span>
                    {lesson.published ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>No site</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <FileEdit className="w-3.5 h-3.5" />
                        <span>Rascunho</span>
                      </span>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {isDeleting ? (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleConfirmDelete(lesson.id)}
                        className="min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60 whitespace-nowrap"
                      >
                        Excluir
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 whitespace-nowrap"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggle(lesson)}
                        className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                      >
                        <Globe className="w-4 h-4 text-slate-500" />
                        <span>{lesson.published ? 'Ocultar' : 'Publicar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditLesson(lesson)}
                        className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Edit3 className="w-4 h-4" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Excluir ${lesson.title}`}
                        onClick={() => setConfirmDeleteId(lesson.id)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-red-700 hover:bg-red-50 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
