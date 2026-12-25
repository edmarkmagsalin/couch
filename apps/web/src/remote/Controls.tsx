import { formatTimestamp, parseTimestamp } from '@couch/core';
import { Button, Card, Input, Slider } from '@couch/ui';
import { Pause, Play, RefreshCw, SkipBack } from 'lucide-react';
import { useState } from 'react';
import type { Playback } from './usePlayback';

const SKIPS = [-15, -5, 5, 15];
const PRESETS = [5, 15, 25, 50, 75, 100];

export function Controls({ playback }: { playback: Playback }) {
  // Not `null` while the time is being typed, so the clock doesn't overwrite it.
  const [draft, setDraft] = useState<string | null>(null);
  const { ready, playing, volume } = playback;
  const percent = volume === null ? null : Math.round(volume * 100);

  return (
    <Card className="flex flex-col gap-2">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const timestamp = parseTimestamp(draft ?? '');
          if (timestamp === null) return playback.setNote('Enter a time like 1:05.');
          void playback.seekTo(timestamp);
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <Input
          className="text-center font-semibold" aria-label="Current time. Type M:SS to seek."
          enterKeyHint="go" autoComplete="off" disabled={!ready}
          value={draft ?? formatTimestamp(playback.position)}
          onFocus={(event) => {
            setDraft(event.target.value);
            event.target.select();
          }}
          onBlur={() => setDraft(null)}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          variant="glass" size="icon" aria-label="Sync from extension" title="Sync from extension"
          disabled={!ready || percent === null} onClick={() => void playback.syncFromExtension()}
        >
          <RefreshCw aria-hidden="true" />
        </Button>
        <Button
          size="icon" aria-label={playing ? 'Pause' : 'Play'} disabled={!ready}
          onClick={() => void playback.togglePlay()}
        >
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
        <Button
          variant="glass" size="icon" aria-label="Back to 0:00" title="Back to 0:00" disabled={!ready}
          onClick={() => void playback.seekTo(0)}
        >
          <SkipBack aria-hidden="true" />
        </Button>
      </form>
      <div className="flex gap-1">
        {SKIPS.map((seconds) => (
          <Button
            key={seconds} variant="glass" className="flex-1 px-0" disabled={!ready}
            aria-label={`Seek ${seconds < 0 ? 'back' : 'forward'} ${Math.abs(seconds)} seconds`}
            onClick={() => void playback.seekBy(seconds)}
          >
            {seconds > 0 ? `+${seconds}` : seconds}s
          </Button>
        ))}
      </div>
      <div className="mt-2 flex justify-between">
        <label htmlFor="volume">Your video volume</label>
        <output htmlFor="volume">{percent === null ? '-' : `${percent}%`}</output>
      </div>
      <Slider
        id="volume" min={0} max={100} value={percent ?? 100} disabled={percent === null}
        onChange={(event) => void playback.changeVolume(Number(event.target.value) / 100)}
      />
      <div className="flex gap-1">
        {PRESETS.map((preset) => (
          <Button
            key={preset} variant="glass" className="min-w-0 flex-1 px-0 text-sm" disabled={percent === null}
            onClick={() => void playback.changeVolume(preset / 100)}
          >
            {preset}%
          </Button>
        ))}
      </div>
      {percent === null && (
        <p className="text-sm text-muted-foreground">
          Open a video with Couch on your computer, using the same name, to set its volume.
        </p>
      )}
      <output className="text-sm text-muted-foreground">{playback.note}</output>
    </Card>
  );
}
