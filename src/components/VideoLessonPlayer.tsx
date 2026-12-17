import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { LevelId } from '../types';

interface VideoLessonPlayerProps {
  videoUrl: string;
  levelId: LevelId;
  levelCode?: string;
  lessonNumber: number;
  title: string;
  content: string;
}

type ResolvedVideo =
  | { kind: 'iframe'; src: string }
  | { kind: 'video'; src: string }
  | { kind: 'invalid' };

function resolveVideoSource(rawUrl: string): ResolvedVideo {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { kind: 'invalid' };

  if (/^\/api\/media\/[a-zA-Z0-9_-]+\.(mp4|webm|mov|m4v|ogv)$/.test(trimmed)) {
    return { kind: 'video', src: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'invalid' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { kind: 'invalid' };
  }

  const host = parsed.hostname.toLowerCase();

  // YouTube (fs=0 keeps fullscreen controlled by the side-by-side container)
  if (
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be'
  ) {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube.com/embed/${videoId}?rel=0&fs=0`,
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const match = /\/(\d+)/.exec(parsed.pathname);
    if (match?.[1]) {
      return {
        kind: 'iframe',
        src: `https://player.vimeo.com/video/${match[1]}`,
      };
    }
  }

  return { kind: 'video', src: parsed.toString() };
}

export function VideoLessonPlayer({
  videoUrl,
  levelId,
  levelCode,
  lessonNumber,
  title,
  content,
}: VideoLessonPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const resolved = useMemo(() => resolveVideoSource(videoUrl), [videoUrl]);

  useEffect(() => {
    function handleFullscreenChange() {
      const fsEl = document.fullscreenElement;
      if (!fsEl && isExpanded) {
        setIsExpanded(false);
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [isExpanded]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isExpanded) {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => undefined);
        }
        setIsExpanded(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded]);

  if (resolved.kind === 'invalid') {
    return null;
  }

  async function toggleExpand() {
    if (!isExpanded) {
      setIsExpanded(true);
      const el = containerRef.current;
      if (el && typeof el.requestFullscreen === 'function') {
        try {
          await el.requestFullscreen();
        } catch {
          // Fallback to fixed full-viewport mode (works on iOS Safari)
        }
      }
    } else {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      setIsExpanded(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className={
        isExpanded
          ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col'
          : 'w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 flex flex-col'
      }
    >
      {/* Top Player Bar with Expand / Fullscreen Button */}
      <div className="flex items-center justify-between gap-3 px-3.5 sm:px-5 py-2.5 bg-slate-900 border-b border-white/10 text-white shrink-0">
        <span className="font-mono text-xs text-blue-300 tabular-nums truncate">
          Nível {levelId}
          {levelCode ? ` · ${levelCode}` : ''} · Aula{' '}
          {String(lessonNumber).padStart(2, '0')}
        </span>

        <button
          type="button"
          onClick={toggleExpand}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
        >
          {isExpanded ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Reduzir</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Ampliar</span>
            </>
          )}
        </button>
      </div>

      {/* Side-by-Side Split: Left Lesson Text | Right Full Uncropped Video */}
      <div
        className={`flex flex-row items-stretch bg-slate-950 ${
          isExpanded
            ? 'flex-1 min-h-0'
            : 'h-[250px] sm:h-[360px] lg:h-[420px]'
        }`}
      >
        {/* Left Side: Lesson Text (never covers video) */}
        <aside
          aria-label="Texto da aula"
          className="w-[42%] sm:w-[36%] lg:w-[34%] bg-slate-900 border-r border-white/10 p-3 sm:p-5 flex flex-col min-w-0"
        >
          {title.trim() && (
            <h3 className="font-display text-xs sm:text-base lg:text-lg font-semibold leading-snug text-white shrink-0">
              {title}
            </h3>
          )}

          <div
            className={`${
              title.trim() ? 'mt-2 pt-2 border-t border-white/10' : ''
            } flex-1 overflow-y-auto pr-1 text-[11px] sm:text-sm leading-relaxed text-slate-200 whitespace-pre-line`}
          >
            {content.trim() ? content : 'Sem texto nesta aula.'}
          </div>
        </aside>

        {/* Right Side: Entire Video Uncropped */}
        <div className="flex-1 min-w-0 bg-black flex items-center justify-center relative">
          {resolved.kind === 'iframe' ? (
            <iframe
              src={resolved.src}
              title={title || 'Vídeo da aula'}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              className="w-full h-full border-0"
            />
          ) : (
            <video
              src={resolved.src}
              controls
              playsInline
              controlsList="nofullscreen"
              preload="metadata"
              className="w-full h-full object-contain bg-black"
            />
          )}
        </div>
      </div>
    </div>
  );
}
