const legacyPages = new Map([
  ['/The Book', '/#genesis'],
  ['/The Need', '/#project'],
  ['/The Book.md', '/notes/the-book/'],
  ['/The Need.md', '/notes/the-need/'],
  ['/Start with Sumerian', '/'],
  ['/Start with Sumerian.md', '/'],
  ['/sumerian', '/'],
  ['/sumerian.html', '/'],
]);

const videoPath = '/include/root-enterprise/spread-sheet-music.mp4';
const videoSHA = '4f6c7834a188af5a5afd1b1beb0f632a867e9e2cf0291936657a9beb5ff334c9';
const videoSize = 38370267;

// R2 stores the original public video because it exceeds the static-asset limit.
const videoKey = `sha256/${videoSHA}`;
const videoETag = `"sha256-${videoSHA}"`;

function byteRange(header) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header ?? '');
  if (!match || (!match[1] && !match[2])) return undefined;

  const start = match[1] ? Number(match[1]) : Math.max(0, videoSize - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), videoSize - 1) : videoSize - 1;
  if (start > end) return null;
  return { offset: start, length: end - start + 1 };
}

async function serveVideo(request, bucket) {
  const headers = new Headers({
    'Accept-Ranges': 'bytes',
    'Content-Type': 'video/mp4',
    'Cache-Control': 'public, max-age=86400',
    'ETag': videoETag,
  });
  const ifNoneMatch = request.headers.get('If-None-Match') ?? '';
  if (ifNoneMatch.split(',').some(tag => ['*', videoETag, `W/${videoETag}`].includes(tag.trim()))) {
    return new Response(null, { status: 304, headers });
  }

  const head = request.method === 'HEAD';
  const ifRange = request.headers.get('If-Range');
  const range = !head && (!ifRange || ifRange === videoETag)
    ? byteRange(request.headers.get('Range'))
    : undefined;
  if (range === null) {
    headers.set('Content-Range', `bytes */${videoSize}`);
    return new Response(null, { status: 416, headers });
  }

  const object = head
    ? await bucket.head(videoKey)
    : await bucket.get(videoKey, range ? { range } : undefined);
  if (object?.size !== videoSize) {
    return new Response('Video temporarily unavailable', { status: 503 });
  }

  headers.set('Content-Length', String(range ? range.length : videoSize));
  if (range) {
    const lastByte = range.offset + range.length - 1;
    headers.set('Content-Range', `bytes ${range.offset}-${lastByte}/${videoSize}`);
  }
  return new Response(head ? null : object.body, { status: range ? 206 : 200, headers });
}

export default {
  fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { 'Allow': 'GET, HEAD' } });
    }

    const url = new URL(request.url);
    const notePath = url.pathname.replace(/(?:\+|%20|%2b)/gi, ' ').replace(/\/$/, '');
    const destination = legacyPages.get(notePath);
    if (destination) {
      return Response.redirect(new URL(destination, url), 302);
    }

    if (url.pathname === videoPath) return serveVideo(request, env.LEGACY_MEDIA);
    return env.ASSETS.fetch(request);
  },
};
