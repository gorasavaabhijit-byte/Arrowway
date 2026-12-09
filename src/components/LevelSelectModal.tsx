import React from 'react';
import { Lock, Star, X } from 'lucide-react';
import { LevelProgress } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface LevelSelectModalProps {
  isOpen: boolean;
  currentLevelId: number;
  highestUnlocked: number;
  progress: Record<number, LevelProgress>;
  onSelectLevel: (levelId: number) => void;
  onClose: () => void;
}

const CHAPTERS = [
  { id: 1, title: '01. Clear Sightlines', subtitle: '4×4 to 6×6 · Core paths', range: [1, 10] as const },
  { id: 2, title: '02. Stone Pillars', subtitle: '6×6 to 7×7 · Immovable blocks', range: [11, 20] as const },
  { id: 3, title: '03. Gate Locks', subtitle: '7×7 to 8×8 · Sequence locks', range: [21, 30] as const },
];

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  isOpen,
  currentLevelId,
  highestUnlocked,
  progress,
  onSelectLevel,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Select Level"
    >
      <div className="w-full max-w-2xl max-h-[86dvh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'var(--font-display)' }}>
              Campaign Puzzles
            </h2>
            <p className="text-xs text-slate-500">
              30 handcrafted &amp; verified boards across 3 chapters
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close level selector"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {CHAPTERS.map((chapter) => {
            const [start, end] = chapter.range;
            const levels = Array.from({ length: end - start + 1 }, (_, i) => start + i);
            return (
              <section key={chapter.id} className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{chapter.title}</h3>
                  <span className="text-xs text-slate-500">{chapter.subtitle}</span>
                </div>

                <div className="grid grid-cols-5 gap-2.5">
                  {levels.map((lvl) => {
                    const p = progress[lvl];
                    const unlocked = lvl <= highestUnlocked;
                    const isCurrent = lvl === currentLevelId;
                    const stars = p?.stars ?? 0;

                    return (
                      <button
                        key={lvl}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectLevel(lvl);
                        }}
                        className={`relative flex flex-col items-center justify-center h-16 rounded-xl border transition-all tabular-nums ${
                          !unlocked
                            ? 'bg-slate-50 border-slate-200/70 text-slate-400 cursor-not-allowed'
                            : isCurrent
                            ? 'bg-blue-600 border-blue-600 text-white shadow-sm cursor-pointer'
                            : p?.completed
                            ? 'bg-white border-slate-200 text-slate-900 hover:border-blue-400 hover:bg-blue-50/40 cursor-pointer'
                            : 'bg-white border-slate-300 text-slate-900 hover:border-blue-500 cursor-pointer'
                        }`}
                      >
                        {unlocked ? (
                          <>
                            <span className="text-base font-bold font-mono leading-none">{lvl}</span>
                            <div className="flex items-center gap-0.5 mt-1.5">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3 h-3 ${
                                    s <= stars
                                      ? isCurrent
                                        ? 'fill-amber-300 text-amber-300'
                                        : 'fill-amber-400 text-amber-400'
                                      : isCurrent
                                      ? 'text-blue-300/60'
                                      : 'text-slate-300'
                                  }`}
                                />
                              ))}
                            </div>
                          </>
                        ) : (
                          <Lock className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
