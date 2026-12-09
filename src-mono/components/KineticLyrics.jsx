import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Music } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { getTrackIdentityKey } from '../utils/trackIdentity';

// Big, bold "kinetic" lyric view: one huge current line with a ghost echo of the previous line behind it.
export default function KineticLyrics() {
  const { lyrics, audioRef, audioCtxRef, isPlaying, currentTrack, library } = usePlayer();
  const [activeIndex, setActiveIndex] = useState(-1);
  const activeRef = useRef(-1);

  const prefs = library?.preferences || {};
  const trackKey = currentTrack ? getTrackIdentityKey(currentTrack) || currentTrack.videoId || '' : '';
  const syncOffset = Number(prefs.lyricSyncOffset || 0) + Number(prefs.trackSyncOffsets?.[trackKey] || 0);
  const lines = (lyrics?.lines || []).filter((l) => (l.text || '').trim() && !/^[♪♫♩♬\s]+$/.test(l.text));
  const isSynced = Boolean(lyrics?.synced && lines.length > 0);

  const tick = useCallback(() => {
    if (!isSynced) return;
    const ctx = audioCtxRef?.current;
    const latency = ctx ? Math.min(0.35, Number(ctx.outputLatency || ctx.baseLatency || 0) || 0) : 0;
    const t = (audioRef?.current?.currentTime || 0) - latency + syncOffset + 0.04;
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].time != null && lines[i].time <= t) idx = i;
      else break;
    }
    if (idx !== activeRef.current) {
      activeRef.current = idx;
      setActiveIndex(idx);
    }
  }, [isSynced, lines, audioRef, audioCtxRef, syncOffset]);

  useEffect(() => {
    tick();
    const audio = audioRef?.current;
    if (!audio) return;
    audio.addEventListener('seeked', tick);
    audio.addEventListener('timeupdate', tick);
    return () => {
      audio.removeEventListener('seeked', tick);
      audio.removeEventListener('timeupdate', tick);
    };
  }, [tick, audioRef, currentTrack?.videoId]);

  useEffect(() => {
    if (!isSynced || !isPlaying) return;
    let raf = 0;
    const loop = () => {
      tick();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isSynced, isPlaying, tick]);

  useEffect(() => {
    activeRef.current = -1;
    setActiveIndex(-1);
  }, [currentTrack?.videoId]);

  if (lyrics?.loading) {
    return <div className="h-40 flex items-center text-zinc-500 text-lg font-semibold">Loading lyrics…</div>;
  }

  if (!lines.length) {
    return (
      <div className="flex items-center gap-4 text-zinc-500">
        <Music size={40} />
        <p className="text-2xl font-bold">Instrumental / no lyrics</p>
      </div>
    );
  }

  const cur = activeIndex >= 0 ? lines[activeIndex] : null;
  const prev = activeIndex > 0 ? lines[activeIndex - 1] : null;
  const next = activeIndex + 1 < lines.length ? lines[activeIndex + 1] : null;
  const curText = cur ? cur.text : '';
  const size = curText.length > 46 ? 'text-4xl lg:text-5xl' : curText.length > 24 ? 'text-5xl lg:text-6xl' : 'text-6xl lg:text-7xl';

  return (
    <div className="relative w-full min-h-[22rem] flex flex-col justify-center overflow-hidden select-none">
      {prev && (
        <p
          key={`ghost-${activeIndex}`}
          className="kinetic-ghost absolute left-0 right-0 top-1/2 -translate-y-1/2 font-black tracking-tight leading-[1.02] text-6xl lg:text-8xl text-white/[0.08] blur-[3px] pointer-events-none"
          aria-hidden="true"
        >
          {prev.text}
        </p>
      )}
      {cur ? (
        <p
          key={`cur-${activeIndex}`}
          className={`kinetic-line relative font-extrabold tracking-tight leading-[1.05] text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.65)] ${size}`}
        >
          {curText}
        </p>
      ) : (
        <p className="relative font-extrabold text-5xl lg:text-6xl text-white/25 leading-tight">
          {lines[0]?.text ? '…' : ''}
        </p>
      )}
      {next && <p className="relative mt-8 font-bold text-2xl lg:text-3xl text-white/25 truncate">{next.text}</p>}
    </div>
  );
}
