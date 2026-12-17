import { BookOpen, Globe, PenLine, PlusCircle } from 'lucide-react';
import type { WorkspaceTab } from './TopBar';

interface MobileBottomBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onNewLesson: () => void;
}

export function MobileBottomBar({
  activeTab,
  onSelectTab,
  onNewLesson,
}: MobileBottomBarProps) {
  return (
    <nav
      aria-label="Navegação inferior"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-16 items-center">
        <button
          type="button"
          onClick={() => onSelectTab('lessons')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 active:scale-[0.96] transition-transform ${
            activeTab === 'lessons' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <BookOpen className="w-5 h-5" strokeWidth={activeTab === 'lessons' ? 2.2 : 1.8} />
          <span className="text-[11px] font-medium tracking-tight leading-none">
            Aulas
          </span>
        </button>

        <button
          type="button"
          onClick={onNewLesson}
          className="min-h-[44px] flex flex-col items-center justify-center gap-1 text-blue-700 active:scale-[0.96] transition-transform"
        >
          <PlusCircle className="w-5 h-5" strokeWidth={2.2} />
          <span className="text-[11px] font-semibold tracking-tight leading-none">
            Nova Aula
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('editor')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 active:scale-[0.96] transition-transform ${
            activeTab === 'editor' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <PenLine className="w-5 h-5" strokeWidth={activeTab === 'editor' ? 2.2 : 1.8} />
          <span className="text-[11px] font-medium tracking-tight leading-none">
            Editor
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('api')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 active:scale-[0.96] transition-transform ${
            activeTab === 'api' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <Globe className="w-5 h-5" strokeWidth={activeTab === 'api' ? 2.2 : 1.8} />
          <span className="text-[11px] font-medium tracking-tight leading-none">
            API
          </span>
        </button>
      </div>
    </nav>
  );
}
