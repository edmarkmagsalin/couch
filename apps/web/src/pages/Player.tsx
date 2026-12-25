import { Button, cn, Dropzone, useFileDrop } from '@couch/ui';
import { FolderOpen, Play, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { pickVideo, VIDEO_ACCEPT } from '../player/local-video';
import { restoreVolume, saveVolume } from '../player/volume';

export function Player() {
  const [video, setVideo] = useState<{ url: string; name: string } | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const element = useRef<HTMLVideoElement>(null);

  function open(files: File[]) {
    const picked = pickVideo(files);
    if (!picked) return;
    setNote('');
    // A wrong file leaves the current video playing.
    if ('error' in picked) return setError(picked.error);
    setError('');
    setBlocked(false);
    setVideo({ url: URL.createObjectURL(picked.file), name: picked.file.name });
  }

  const dragging = useFileDrop(open);

  useEffect(() => {
    if (!video) return;
    const player = element.current!;
    restoreVolume(player);
    player.play().catch((problem: Error) => {
      if (problem.name === 'NotAllowedError') setBlocked(true);
    });
    // Frees the file when it is replaced or closed, or the page is left.
    return () => URL.revokeObjectURL(video.url);
  }, [video]);

  function close() {
    setVideo(null);
    setError('');
    setNote('Video removed.');
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 md:px-6">
      {video ? (
        <section
          aria-label="Player"
          className={cn('flex flex-col gap-3 rounded-2xl', dragging && 'outline-2 outline-offset-4 outline-primary outline-dashed')}
        >
          <div className="relative">
            <video
              key={video.url} ref={element} src={video.url} controls playsInline preload="metadata"
              className="aspect-video w-full rounded-2xl bg-black"
              onPlay={() => setBlocked(false)}
              onVolumeChange={(event) => saveVolume(event.currentTarget)}
              onError={() => setError('This video can’t be played. Support depends on your browser and the file’s codecs.')}
            />
            {blocked && (
              <Button className="absolute inset-0 m-auto h-11 w-max rounded-full px-5" onClick={() => void element.current?.play()}>
                <Play aria-hidden="true" />Press to play
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 font-semibold break-all">
              <span className="mr-2 rounded-full border px-2.5 py-0.5 text-xs font-bold">LOCAL</span>
              {video.name}
            </p>
            <Button variant="glass" className="rounded-full" onClick={close}>
              <X aria-hidden="true" />Close video
            </Button>
          </div>
        </section>
      ) : (
        <Dropzone
          accept={VIDEO_ACCEPT} dragging={dragging} onFiles={open}
          buttonLabel={<><FolderOpen aria-hidden="true" />Choose video</>}
        >
          <Upload aria-hidden="true" className="size-12 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Drop a video here</h1>
          <p className="text-muted-foreground">MP4, WebM or MKV.</p>
        </Dropzone>
      )}
      <output className="text-destructive empty:hidden">{error}</output>
      <output className="text-muted-foreground empty:hidden">{note}</output>
      <p className="text-muted-foreground">Your video stays on your device.</p>
    </div>
  );
}
