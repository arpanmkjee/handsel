export interface Video {
  provider: 'youtube' | 'loom';
  id: string;
}

const YOUTUBE_ID = /^[\w-]{11}$/;
const LOOM_ID = /^[0-9a-f]{32}$/;

/** Finds the video in a link that people copy from YouTube or Loom. */
export function videoIn(url: string): Video | null {
  if (!URL.canParse(url)) return null;
  const { hostname, pathname, searchParams } = new URL(url);
  const host = hostname.replace(/^(www|m)\./, '');
  const [first = '', second = ''] = pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' || host === 'youtube.com') {
    const id =
      host === 'youtu.be'
        ? first
        : first === 'watch'
          ? (searchParams.get('v') ?? '')
          : ['shorts', 'live', 'embed'].includes(first)
            ? second
            : '';
    return YOUTUBE_ID.test(id) ? { provider: 'youtube', id } : null;
  }
  if (host === 'loom.com' && ['share', 'embed'].includes(first)) {
    // Loom can put the title of the video before the id.
    const id = second.slice(-32);
    return LOOM_ID.test(id) ? { provider: 'loom', id } : null;
  }
  return null;
}
