import type { Engine } from './embedded-subtitles';

/** ffmpeg.wasm in a worker. Everything is imported here so it only downloads when needed. */
export async function createFfmpegEngine(): Promise<Engine> {
  const [{ FFmpeg, FFFSType }, { default: coreURL }, { default: wasmURL }] = await Promise.all([
    import('@ffmpeg/ffmpeg'),
    import('@ffmpeg/core?url'),
    import('@ffmpeg/core/wasm?url'),
  ]);
  const ffmpeg = new FFmpeg();
  let lines: string[] = [];
  ffmpeg.on('log', ({ message }) => lines.push(message));
  let closed = false;

  return {
    async open(video) {
      await ffmpeg.load({ coreURL, wasmURL });
      await ffmpeg.createDir('/input');
      // Reads the file in pieces, so large videos don't have to fit in memory.
      const mounted = await ffmpeg.mount(FFFSType.WORKERFS, { blobs: [{ name: 'video.mkv', data: video }] }, '/input');
      if (!mounted) throw new Error('The video couldn’t be opened.');
      return '/input/video.mkv';
    },
    async run(args) {
      lines = [];
      const code = await ffmpeg.exec(args);
      return { code, log: lines.join('\n') };
    },
    async read(path) {
      const data = await ffmpeg.readFile(path, 'utf8');
      return typeof data === 'string' ? data : new TextDecoder().decode(data);
    },
    close() {
      if (closed) return;
      closed = true;
      ffmpeg.terminate();
    },
  };
}
