export const VIDEO_ACCEPT = 'video/*,.mkv,.avi';

type Picked = { file: File } | { error: string };

export function pickVideo(files: File[]): Picked | null {
  if (!files.length) return null;
  if (files.length > 1) return { error: 'Drop one video at a time.' };
  const [file] = files;
  // Some systems give MKV and AVI files no type.
  if (!file.type.startsWith('video/') && !/\.(mkv|avi|mp4|webm)$/i.test(file.name)) {
    return { error: 'Choose a video file to start watching.' };
  }
  return { file };
}
