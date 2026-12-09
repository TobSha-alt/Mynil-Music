import React, { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Moon, Gauge, Check, Volume2 } from 'lucide-react';
import { usePlayer, EQ_PRESETS } from '../context/PlayerContext';

const SPEEDS = [0.8, 1, 1.15, 1.25, 1.5];
const TIMER_OPTIONS = [
  { id: null, label: 'Off' },
  { id: 'end', label: 'End of track' },
  { id: 15, label: '15 min' },
  { id: 30, label: '30 min' },
  { id: 45, label: '45 min' },
  { id: 60, label: '1 hour' },
];

export default function AudioToolsMenu({ direction = 'up', align = 'right' }) {
  const { playbackRate, setPlaybackRate, sleepTimer, sleepRemainingMins, setSleepTimer, library, updatePref } = usePlayer();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const prefs = library?.preferences || {};
  const eqPreset = prefs.eqPreset || 'flat';
  const normOn = Boolean(prefs.volumeNormalization);
  const keepPitch = prefs.preservePitch !== false;
  const hasActiveSetting = playbackRate !== 1 || Boolean(sleepTimer?.mode) || eqPreset !== 'flat' || normOn;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative no-drag">
      <button
        onClick={() => setOpen((o) => !o)}
        className={`relative p-2 rounded-xl transition-all duration-150 active:scale-90 flex items-center gap-1 ${
          hasActiveSetting || open
            ? 'text-emerald-400 bg-emerald-400/12'
            : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
        }`}
        title="Playback Speed & Sleep Timer"
      >
        <SlidersHorizontal size={15} />
        {sleepTimer?.mode && (
          <span className="text-[10px] font-mono font-bold tabular-nums">
            {sleepTimer.mode === 'end' ? 'End' : `${sleepRemainingMins}m`}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`glass-menu absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } ${
            direction === 'up' ? 'bottom-full mb-2.5' : 'top-full mt-2'
          } w-72 rounded-2xl p-3 z-50 animate-modal-pop space-y-3`}
        >
          <div>
            <div className="flex items-center justify-between px-1 mb-2">
              <div className="flex items-center gap-1.5">
                <Volume2 size={12} className="text-emerald-400" />
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                  Equalizer &amp; Sound
                </p>
              </div>
              <button
                type="button"
                onClick={() => updatePref({ volumeNormalization: !normOn })}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition ${
                  normOn ? 'bg-emerald-400 text-black' : 'bg-white/[0.07] text-zinc-300 hover:bg-white/[0.14]'
                }`}
                title="Level out quiet & loud tracks automatically"
              >
                Normalize {normOn ? 'On' : 'Off'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {Object.entries(EQ_PRESETS).map(([id, p]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updatePref({ eqPreset: id })}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold text-left truncate transition ${
                    eqPreset === id
                      ? 'bg-emerald-400 text-black shadow'
                      : 'bg-white/[0.05] hover:bg-white/[0.12] text-zinc-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {eqPreset === 'custom' && (
              <div className="mt-2 pt-2 border-t border-white/[0.07] space-y-1.5 px-1">
                {[
                  { key: 'eqCustomLow', label: 'Bass', val: Number(prefs.eqCustomLow ?? 0) },
                  { key: 'eqCustomMid', label: 'Mid', val: Number(prefs.eqCustomMid ?? 0) },
                  { key: 'eqCustomHigh', label: 'Treble', val: Number(prefs.eqCustomHigh ?? 0) },
                ].map((b) => (
                  <div key={b.key} className="flex items-center gap-2 text-[10px]">
                    <span className="w-10 text-zinc-300 font-semibold">{b.label}</span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={b.val}
                      onChange={(e) => updatePref({ eqPreset: 'custom', [b.key]: Number(e.target.value) })}
                      className="flex-1 accent-emerald-400 cursor-pointer"
                    />
                    <span className="w-10 text-right font-mono text-zinc-300">
                      {b.val > 0 ? `+${b.val}` : b.val}dB
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2.5 border-t border-white/[0.08]">
            <div className="flex items-center justify-between px-1 mb-2">
              <div className="flex items-center gap-1.5">
                <Gauge size={12} className="text-emerald-400" />
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                  Playback Speed
                </p>
              </div>
              {playbackRate !== 1 && (
                <button
                  type="button"
                  onClick={() => updatePref({ preservePitch: !keepPitch })}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition ${
                    !keepPitch ? 'bg-emerald-400 text-black' : 'bg-white/[0.07] text-zinc-300 hover:bg-white/[0.14]'
                  }`}
                  title="Shift pitch naturally with speed (Slowed / Nightcore)"
                >
                  {keepPitch ? 'Keep Pitch' : 'Tape Pitch'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {SPEEDS.map((r) => (
                <button
                  key={r}
                  onClick={() => setPlaybackRate(r)}
                  className={`py-1.5 rounded-lg text-[11px] font-mono font-semibold transition ${
                    playbackRate === r
                      ? 'bg-emerald-400 text-black shadow'
                      : 'bg-white/[0.05] hover:bg-white/[0.12] text-zinc-300'
                  }`}
                >
                  {r}×
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2.5 border-t border-white/[0.08]">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <div className="flex items-center gap-1.5">
                <Moon size={12} className="text-violet-400" />
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                  Sleep Timer
                </p>
              </div>
              {sleepTimer?.mode && (
                <span className="text-[10px] font-mono text-emerald-400">
                  {sleepTimer.mode === 'end' ? 'End of track' : `${sleepRemainingMins}m left`}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {TIMER_OPTIONS.map((opt) => {
                const active =
                  (opt.id === null && !sleepTimer?.mode) ||
                  (opt.id === 'end' && sleepTimer?.mode === 'end') ||
                  (typeof opt.id === 'number' &&
                    sleepTimer?.mode === 'timed' &&
                    sleepTimer?.minutes === opt.id);
                return (
                  <button
                    key={String(opt.id)}
                    onClick={() => {
                      setSleepTimer(opt.id);
                      setOpen(false);
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      active
                        ? 'bg-white/[0.14] text-white'
                        : 'text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check size={12} className="text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
