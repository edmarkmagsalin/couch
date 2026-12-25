import { isSubtitle } from './subtitles';

export const VIDEO_ACCEPT = 'video/*,.mkv,.avi';

type Picked = { video?: File; subtitle?: File } | { error: string };

/** A video, a subtitle file, or one of each. */
export function pickFiles(files: File[]): Picked | null {
  if (!files.length) return null;
  const subtitle = files.find(isSubtitle);
  const [video, extra] = files.filter((file) => file !== subtitle);
  if (extra) return { error: 'Drop one video and one subtitle file at a time.' };
  // Some systems give MKV and AVI files no type.
  if (video && !video.type.startsWith('video/') && !/\.(mkv|avi|mp4|webm)$/i.test(video.name)) {
    return { error: 'Choose a video file to start watching.' };
  }
  return { video, subtitle };
}
