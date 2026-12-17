import { Lock, Plus } from 'lucide-react';

export type WorkspaceTab = 'lessons' | 'editor' | 'api';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onNewLesson: () => void;
  onLockSession: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onNewLesson,
  onLockSession,
}: TopBarProps) {
  return (
    <header className="md:sticky md:top-0 z-30 border-b border-slate-200 bg-white">
      {/* Mobile Compact Header (non-sticky so sticky chrome stays <= 15%) */}
      <div className="md:hidden px-4 h-14 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelectTab('lessons')}
          className="font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left"
        >
          Lexicon Studio
        </button>
        <button
          type="button"
          onClick={onLockSession}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
        >
          <Lock className="w-4 h-4 text-slate-500" />
          <span>Bloquear</span>
        </button>
      </div>

      {/* Desktop 3-Zone Top Bar */}
      <div className="hidden md:flex mx-auto max-w-7xl px-6 h-16 items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('lessons')}
          className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
        >
          Lexicon Studio
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Navegação principal" className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onSelectTab('lessons')}
            className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              activeTab === 'lessons'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Aulas e Níveis
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('editor')}
            className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              activeTab === 'editor'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Editor da Aula
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('api')}
            className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              activeTab === 'api'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            API
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onNewLesson}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Aula</span>
          </button>
        </div>
      </div>
    </header>
  );
}
