// ============================================================================
// WHAT'S NEW: every update, newest first, back to the Club. Tap one and its
// splash plays again.
// ============================================================================
import { X } from 'lucide-react';
import { Sheet } from './Sheet.jsx';
import { UPDATES } from './splash/updates.jsx';
import { triggerHaptic } from '../lib/feedback.js';

export function WhatsNew({ onOpen, onClose, covered = false }) {
  const list = [...UPDATES].reverse();
  return (
    <Sheet onClose={onClose} label="What's new" className="max-h-[90dvh] flex flex-col pt-6 overflow-hidden" dismissible={!covered}>
      {(close) => (
        <>
          <div className="px-5 pb-3 flex items-center justify-between">
            <h3 className="text-[24px] font-black tracking-tight">What&apos;s new</h3>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
            <div className="wn-list">
              {list.map((u, i) => (
                <button
                  key={u.id}
                  onClick={(e) => {
                    triggerHaptic(8);
                    const r = e.currentTarget.getBoundingClientRect();
                    onOpen(u.id, { x: r.left + r.width / 2, y: Math.max(90, Math.min(window.innerHeight - 90, r.top + 80)) });
                  }}
                  className="wn-card forge-tap forge-list-in"
                  style={{ animationDelay: `${60 + i * 80}ms` }}
                >
                  <span className="wn-pic block" aria-hidden="true">
                    <span className={`sp-art block ${u.slide ? 'slide' : ''}`} style={{ display: 'flex' }}>
                      {u.art(!covered)}
                    </span>
                  </span>
                  <span className="wn-text">
                    <b>
                      {u.name} {i === 0 && <em>Newest</em>}
                    </b>
                    <span>{u.line}</span>
                    {u.also && <span>{u.also}</span>}
                    <small>{u.date}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}
