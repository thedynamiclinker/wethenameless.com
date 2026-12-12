import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import worker from '../worker.mjs';

const hosts = ['wethenameless.com', 'the-book-of-we.org'];
const site = new URL('../site/', import.meta.url);
const unavailable = new URL('404.html', site);
const videoPath = '/include/root-enterprise/spread-sheet-music.mp4';
const videoSize = 38370267;
const mediaPrefix = '/_root-media/4f6c7834a188af5a5afd1b1beb0f632a867e9e2cf0291936657a9beb5ff334c9/';
const partSize = 20 * 1024 * 1024;
const video = await readFile(new URL(videoPath.slice(1), site));

function environment() {
  return {
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        if (url.pathname.startsWith(mediaPrefix)) {
          const match = /^(0|1)\.bin$/.exec(url.pathname.slice(mediaPrefix.length));
          if (!match) return new Response(null, { status: 404 });
          const offset = Number(match[1]) * partSize;
          return new Response(video.subarray(offset, offset + partSize));
        }
        const file = new URL(decodeURI(url.pathname.slice(1)) + (url.pathname.endsWith('/') ? 'index.html' : ''), site);
        try {
          return new Response(await readFile(file));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          return new Response(await readFile(unavailable), { status: 404 });
        }
      },
    },
  };
}

for (const host of hosts) {
  const env = environment();
  const base = `https://${host}`;
  const fetch = (path, options) => worker.fetch(new Request(base + path, options), env);

  test(`legacy redirects keep the requested hostname on ${host}`, async () => {
    const aliases = [
      ['/The+Book', '/#genesis'], ['/The%20Book', '/#genesis'], ['/The%2BBook/', '/#genesis'],
      ['/The+Need', '/#project'], ['/The%20Need', '/#project'], ['/The%2BNeed/', '/#project'],
      ['/The+Book.md', '/notes/the-book/'], ['/The%20Need.md', '/notes/the-need/'],
      ['/Start+with+Sumerian', '/'], ['/Start%20with%20Sumerian.md', '/'],
      ['/sumerian', '/'], ['/sumerian.html', '/'],
    ];
    for (const [alias, destination] of aliases) {
      const response = await fetch(alias);
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('Location'), base + destination);
    }
  });

  test(`public site, archived notes, assets and misses work on ${host}`, async () => {
    const home = await fetch('/');
    assert.equal(home.status, 200);
    assert.match(await home.text(), /https:\/\/wethenameless\.com\//);

    for (const note of ['the-book', 'the-need']) {
      const page = await fetch(`/notes/${note}/`);
      assert.equal(page.status, 200);
      assert.match(await page.text(), new RegExp(`https://wethenameless.com/notes/${note}/`));
      const original = await fetch(`/notes/${note}/source.md`);
      assert.equal(original.status, 200);
      assert.ok((await original.text()).length > 4000);
    }

    const oldAttachment = await fetch('/include/bible/reading-the-bible-is-such-a-burden-brief.png');
    assert.equal(oldAttachment.status, 200);
    assert.deepEqual(Buffer.from(await oldAttachment.arrayBuffer()).subarray(0, 4), Buffer.from([137, 80, 78, 71]));

    for (const miss of ['/not-a-real-note', '/missing-file.png']) {
      const response = await fetch(miss);
      assert.equal(response.status, 404);
      assert.match(await response.text(), /Page not found/);
    }
  });

  test(`original video supports range, HEAD and caching on ${host}`, async () => {
    const head = await fetch(videoPath, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('Content-Type'), 'video/mp4');
    assert.equal(Number(head.headers.get('Content-Length')), videoSize);
    assert.equal(head.body, null);
    const etag = head.headers.get('ETag');

    const unchanged = await fetch(videoPath, { headers: { 'If-None-Match': `W/${etag}` } });
    assert.equal(unchanged.status, 304);

    const ranged = await fetch(videoPath, { headers: { 'Range': 'bytes=4-7', 'If-Range': etag } });
    assert.equal(ranged.status, 206);
    assert.equal(ranged.headers.get('Content-Range'), `bytes 4-7/${videoSize}`);
    assert.equal(ranged.headers.get('Content-Length'), '4');
    assert.equal(await ranged.text(), 'ftyp');

    const crossPart = await fetch(videoPath, { headers: { 'Range': `bytes=${partSize - 8}-${partSize + 7}` } });
    assert.equal(crossPart.status, 206);
    assert.deepEqual(Buffer.from(await crossPart.arrayBuffer()), video.subarray(partSize - 8, partSize + 8));
    assert.equal((await fetch(mediaPrefix + '0.bin')).status, 404);

    const tail = await fetch(videoPath, { headers: { 'Range': 'bytes=-65' } });
    assert.equal(tail.status, 206);
    assert.equal(tail.headers.get('Content-Range'), `bytes ${videoSize - 65}-${videoSize - 1}/${videoSize}`);
    assert.equal((await tail.arrayBuffer()).byteLength, 65);

    const impossible = await fetch(videoPath, { headers: { 'Range': `bytes=${videoSize}-` } });
    assert.equal(impossible.status, 416);
    assert.equal(impossible.headers.get('Content-Range'), `bytes */${videoSize}`);
  });
}
