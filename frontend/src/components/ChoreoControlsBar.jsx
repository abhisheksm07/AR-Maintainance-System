import React from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

/**
 * Shared 3D Step Choreography Playback Bar.
 * Reused by both MaintenanceProcedurePage.jsx and MobileARPage.jsx so playback,
 * replay, speed cycling, scrubbing, and beat captions never drift out of sync.
 */
export default function ChoreoControlsBar({
  choreoStatus,
  choreoPlaying,
  choreoSpeed,
  onTogglePlay,
  onRestart,
  onCycleSpeed,
  onScrub,
  className = 'choreo-bar'
}) {
  return (
    <div className={className} role="region" aria-label="3D step animation playback">
      <button
        type="button"
        className="choreo-btn"
        title={choreoStatus.finished ? 'Replay step' : choreoPlaying ? 'Pause' : 'Play'}
        onClick={onTogglePlay}
      >
        {choreoStatus.finished ? (
          <RotateCcw size={13} />
        ) : choreoPlaying ? (
          <Pause size={13} />
        ) : (
          <Play size={13} />
        )}
      </button>
      <button
        type="button"
        className="choreo-btn"
        title="Restart step from beginning"
        onClick={onRestart}
      >
        <RotateCcw size={13} />
      </button>
      <button
        type="button"
        className="choreo-speed"
        title="Cycle speed"
        onClick={onCycleSpeed}
      >
        {choreoSpeed}x
      </button>
      <input
        type="range"
        className="choreo-scrub"
        min={0}
        max={1}
        step={0.01}
        value={choreoStatus.progress ?? 0}
        aria-label="Scrub step animation"
        onChange={(e) => onScrub(Number(e.target.value))}
      />
      <span className="choreo-caption">
        {choreoStatus.finished ? 'Done · ' : ''}
        {choreoStatus.total > 1 ? `Beat ${choreoStatus.index + 1}/${choreoStatus.total}: ` : ''}
        {choreoStatus.caption}
      </span>
    </div>
  );
}
