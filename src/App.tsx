import { useCallback, useEffect, useState } from 'react';
import {
  changeTeacherPin,
  createLesson,
  deleteLesson,
  fetchAuthStatus,
  fetchWorkspace,
  logoutTeacher,
  regeneratePublicApiKey,
  saveIntegrationConfig,
  updateLesson,
  updateLevelInfo,
} from './api';
import { ApiIntegrationPanel } from './components/ApiIntegrationPanel';
import { LessonEditor } from './components/LessonEditor';
import { LessonsWorkspace } from './components/LessonsWorkspace';
import { MobileBottomBar } from './components/MobileBottomBar';
import { PinLockScreen } from './components/PinLockScreen';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import type {
  AuthStatus,
  IntegrationConfig,
  Lesson,
  LevelId,
  LevelInfo,
} from './types';

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [levels, setLevels] = useState<LevelInfo[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [integration, setIntegration] = useState<IntegrationConfig | null>(null);
  const [authSource, setAuthSource] = useState<'env' | 'claimed'>('claimed');

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('lessons');
  const [selectedLevel, setSelectedLevel] = useState<LevelId | 'all'>('all');
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editorDefaultLevel, setEditorDefaultLevel] = useState<LevelId>(1);
  const [toast, setToast] = useState<string | null>(null);

  const loadAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
    } catch {
      setAuthStatus({ configured: true, source: 'claimed' });
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  const loadWorkspaceData = useCallback(async (activeToken: string) => {
    setLoadingWorkspace(true);
    setLoadError(null);
    try {
      const data = await fetchWorkspace(activeToken);
      setLevels(data.levels);
      setLessons(data.lessons);
      setIntegration(data.integration);
      setAuthSource(data.authSource);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Falha ao carregar dados do portal.';
      setLoadError(message);
      if (message.toLowerCase().includes('sessão')) {
        setToken(null);
      }
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadWorkspaceData(token);
    }
  }, [token, loadWorkspaceData]);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }

  async function handleLockSession() {
    if (token) {
      await logoutTeacher(token);
    }
    setToken(null);
    setEditingLesson(null);
    setActiveTab('lessons');
    loadAuthStatus();
  }

  function handleStartNewLesson(levelOverride?: LevelId) {
    const targetLevel: LevelId =
      levelOverride ?? (selectedLevel === 'all' ? 1 : selectedLevel);
    setEditingLesson(null);
    setEditorDefaultLevel(targetLevel);
    setActiveTab('editor');
  }

  function handleEditLesson(lesson: Lesson) {
    setEditingLesson(lesson);
    setEditorDefaultLevel(lesson.levelId);
    setActiveTab('editor');
  }

  function getSuggestedLessonNumber(levelId: LevelId): number {
    const levelLessons = lessons.filter((l) => l.levelId === levelId);
    return (
      levelLessons.reduce((max, l) => Math.max(max, l.lessonNumber), 0) + 1
    );
  }

  async function handleSaveLesson(
    payload: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt'>,
    existingId: string | null
  ) {
    if (!token) return;
    if (existingId) {
      const res = await updateLesson(token, existingId, payload);
      setLessons((prev) =>
        prev
          .map((l) => (l.id === existingId ? res.lesson : l))
          .sort((a, b) =>
            a.levelId !== b.levelId
              ? a.levelId - b.levelId
              : a.lessonNumber - b.lessonNumber
          )
      );
      showToast('Aula atualizada e disponibilizada na API.');
    } else {
      const res = await createLesson(token, payload);
      setLessons((prev) =>
        [...prev, res.lesson].sort((a, b) =>
          a.levelId !== b.levelId
            ? a.levelId - b.levelId
            : a.lessonNumber - b.lessonNumber
        )
      );
      showToast('Nova aula criada com sucesso.');
    }
    setEditingLesson(null);
    setSelectedLevel(payload.levelId);
    setActiveTab('lessons');
  }

  async function handleTogglePublish(lesson: Lesson) {
    if (!token) return;
    const res = await updateLesson(token, lesson.id, {
      levelId: lesson.levelId,
      lessonNumber: lesson.lessonNumber,
      category: lesson.category || 'Gramática',
      title: lesson.title,
      summary: lesson.summary,
      grammarTopic: lesson.grammarTopic,
      content: lesson.content,
      videoUrl: lesson.videoUrl || '',
      durationMinutes: lesson.durationMinutes,
      published: !lesson.published,
      vocabulary: lesson.vocabulary,
      exercises: lesson.exercises,
    });
    setLessons((prev) => prev.map((l) => (l.id === lesson.id ? res.lesson : l)));
    showToast(
      res.lesson.published
        ? 'Aula publicada na API do site público.'
        : 'Aula movida para rascunho privado.'
    );
  }

  async function handleDeleteLesson(id: string) {
    if (!token) return;
    const res = await deleteLesson(token, id);
    void res;
    setLessons((prev) => prev.filter((l) => l.id !== id));
    showToast('Aula removida.');
  }

  async function handleSaveLevel(
    levelId: LevelId,
    payload: { name: string; description: string }
  ) {
    if (!token) return;
    const updated = await updateLevelInfo(token, levelId, payload);
    setLevels((prev) => prev.map((l) => (l.id === levelId ? updated : l)));
    showToast('Descrição do nível atualizada.');
  }

  async function handleSaveIntegrationConfig(
    config: Omit<IntegrationConfig, 'publicApiKey'>
  ) {
    if (!token) return;
    const updated = await saveIntegrationConfig(token, config);
    setIntegration(updated);
  }

  async function handleRegenerateKey() {
    if (!token) return;
    const updated = await regeneratePublicApiKey(token);
    setIntegration(updated);
  }

  async function handleChangePin(currentPin: string, newPin: string) {
    if (!token) return;
    await changeTeacherPin(token, currentPin, newPin);
  }

  if (!authStatus) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Carregando portal...</p>
      </div>
    );
  }

  if (!token) {
    return (
      <PinLockScreen
        authStatus={authStatus}
        onAuthenticated={(newToken) => setToken(newToken)}
        onStatusRefresh={loadAuthStatus}
      />
    );
  }

  function handleSelectTab(tab: WorkspaceTab) {
    if (tab === 'editor' && !editingLesson) {
      setEditorDefaultLevel(selectedLevel === 'all' ? 1 : selectedLevel);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNewLesson={() => handleStartNewLesson()}
        onLockSession={handleLockSession}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-5 left-4 right-4 md:left-auto md:right-5 z-50 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg text-center md:text-left"
        >
          {toast}
        </div>
      )}

      <main className="flex-1 pb-24 md:pb-8">
        {loadingWorkspace && levels.length === 0 ? (
          <div className="mx-auto max-w-7xl px-6 py-16 text-center text-sm text-slate-600">
            Carregando aulas e níveis...
          </div>
        ) : loadError && levels.length === 0 ? (
          <div className="mx-auto max-w-xl px-6 py-16 text-center space-y-4">
            <p className="text-sm text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={() => loadWorkspaceData(token)}
              className="min-h-[44px] rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800"
            >
              Tentar Novamente
            </button>
          </div>
        ) : activeTab === 'lessons' ? (
          <LessonsWorkspace
            levels={levels}
            lessons={lessons}
            selectedLevel={selectedLevel}
            onSelectLevel={setSelectedLevel}
            onEditLesson={handleEditLesson}
            onCreateLessonInLevel={(lvlId) => handleStartNewLesson(lvlId)}
            onTogglePublish={handleTogglePublish}
            onDeleteLesson={handleDeleteLesson}
            onSaveLevel={handleSaveLevel}
            onLockSession={handleLockSession}
          />
        ) : activeTab === 'editor' ? (
          <LessonEditor
            authToken={token}
            levels={levels}
            existingLesson={editingLesson}
            defaultLevelId={editorDefaultLevel}
            suggestedLessonNumber={getSuggestedLessonNumber(
              editingLesson?.levelId ?? editorDefaultLevel
            )}
            onCancel={() => {
              setEditingLesson(null);
              setActiveTab('lessons');
            }}
            onSave={handleSaveLesson}
          />
        ) : (
          integration && (
            <ApiIntegrationPanel
              integration={integration}
              authSource={authSource}
              onSaveConfig={handleSaveIntegrationConfig}
              onRegenerateKey={handleRegenerateKey}
              onChangePin={handleChangePin}
            />
          )
        )}
      </main>

      {activeTab !== 'editor' && (
        <MobileBottomBar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onNewLesson={() => handleStartNewLesson()}
        />
      )}
    </div>
  );
}
