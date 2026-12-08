import { useState, useMemo, useRef } from 'react';
import {
  Copy,
  X,
  Sparkles,
  Download,
  Upload,
  CheckCircle2,
} from 'lucide-react';
import { getDateKey, readFileAsText, downloadTextFile } from '../../lib/utils.js';
import { SAMPLE_WORKOUT_JSON, parseWorkoutJSONImport, buildSplitExportJSON } from '../../lib/routines.js';

// ============================================================================
// ROUTINE SHARE / IMPORT (JSON FILE, PASTED JSON, FENCED MD, OR LEGACY CODE)
// ============================================================================
export function RoutineTransferModal({ routines, allExercises, onImport, onClose, showToast }) {
  const [tab, setTab] = useState('import');
  const [text, setText] = useState('');
  const [mode, setMode] = useState(routines.length > 0 ? 'append' : 'replace');
  const fileRef = useRef(null);

  const preview = useMemo(() => {
    if (!text.trim()) return null;
    try {
      return { ok: true, ...parseWorkoutJSONImport(text, allExercises) };
    } catch (err) {
      return { ok: false, error: err?.message || 'Invalid JSON' };
    }
  }, [text, allExercises]);

  const exportText = useMemo(
    () =>
      buildSplitExportJSON(routines, (id) => (allExercises.find((e) => e.id === id) || { name: id }).name),
    [routines, allExercises]
  );

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setText(await readFileAsText(file));
    } catch {
      showToast('Could not read that file');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="w-full max-w-[440px] max-h-[88vh] overflow-y-auto rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-4 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">Import or Export Split</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#09090B] border border-white/[0.06]">
          {[
            { id: 'import', label: 'Import', icon: Upload },
            { id: 'export', label: 'Export', icon: Download },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`min-h-[40px] rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
                  tab === t.id ? 'bg-[#1C1C21] accent-text' : 'text-zinc-400'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'import' ? (
          <div className="space-y-3 forge-fade">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste FORGE JSON, a ```json block, or a split code..."
              rows={6}
              className="w-full bg-[#1C1C21] rounded-2xl p-3.5 text-sm font-mono outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => fileRef.current?.click()}
                className="min-h-[46px] rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2 forge-tap"
              >
                <Upload className="w-4 h-4 accent-text" /> Upload File
              </button>
              <button
                onClick={() => setText(SAMPLE_WORKOUT_JSON)}
                className="min-h-[46px] rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2 forge-tap"
              >
                <Sparkles className="w-4 h-4 accent-text" /> Sample
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,.txt,.md,application/json,text/plain"
                onChange={handleFile}
                className="hidden"
              />
            </div>

            {preview && (
              <div
                className={`p-3.5 rounded-2xl text-sm ${
                  preview.ok ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                }`}
              >
                {preview.ok ? (
                  <>
                    <p className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Found {preview.routines.length}{' '}
                      {preview.routines.length === 1 ? 'day' : 'days'}
                    </p>
                    <p className="mt-1 text-zinc-300">{preview.routines.map((r) => r.name).join(' · ')}</p>
                    {preview.newCustomExercises.length > 0 && (
                      <p className="mt-1 text-zinc-400 text-xs">
                        +{preview.newCustomExercises.length} new custom exercise
                        {preview.newCustomExercises.length === 1 ? '' : 's'}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="font-semibold">{preview.error}</p>
                )}
              </div>
            )}

            {routines.length > 0 && (
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#09090B] border border-white/[0.06]">
                {[
                  { id: 'append', label: 'Add to my split' },
                  { id: 'replace', label: 'Replace my split' },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`min-h-[40px] rounded-xl text-[13px] font-semibold transition ${
                      mode === m.id ? 'bg-[#1C1C21] accent-text' : 'text-zinc-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            <button
              disabled={!preview?.ok}
              onClick={() =>
                onImport({ routines: preview.routines, newCustomExercises: preview.newCustomExercises, mode })
              }
              className="w-full min-h-[50px] rounded-2xl accent-bg text-base font-bold disabled:opacity-40 forge-tap"
            >
              Import Split
            </button>
          </div>
        ) : (
          <div className="space-y-3 forge-fade">
            {routines.length === 0 ? (
              <p className="text-sm text-zinc-400 text-center py-6">No workout days to export yet.</p>
            ) : (
              <>
                <p className="text-sm text-zinc-400">
                  {routines.length} {routines.length === 1 ? 'day' : 'days'} · includes warm-ups, lifts &amp; cool-downs.
                </p>
                <textarea
                  readOnly
                  value={exportText}
                  rows={8}
                  className="w-full bg-[#09090B] rounded-2xl p-3.5 text-xs font-mono text-zinc-300 outline-none"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(exportText);
                      showToast('Split JSON copied!');
                    }}
                    className="min-h-[48px] rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2 forge-tap"
                  >
                    <Copy className="w-4 h-4 accent-text" /> Copy JSON
                  </button>
                  <button
                    onClick={() => {
                      const ok = downloadTextFile(`forge-split-${getDateKey()}.json`, exportText);
                      showToast(ok ? 'Split JSON downloaded' : 'Download blocked — use Copy');
                    }}
                    className="min-h-[48px] rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-2 forge-tap"
                  >
                    <Download className="w-4 h-4" /> Download
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
