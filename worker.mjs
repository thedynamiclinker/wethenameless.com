const legacyPages = new Map([
  ['/The Book', '/#genesis'],
  ['/The Need', '/#project'],
  ['/Start with Sumerian', '/'],
  ['/Start with Sumerian.md', '/'],
  ['/sumerian', '/'],
  ['/sumerian.html', '/'],
]);

export default {
  fetch(request) {
    const url = new URL(request.url);
    const notePath = url.pathname.replace(/(?:\+|%20|%2b)/gi, ' ').replace(/\/$/, '');
    const destination = legacyPages.get(notePath);
    if (destination) {
      return Response.redirect(new URL(destination, url), 302);
    }

    // Obsidian Publish still serves any notes and attachments outside this site.
    if (url.hostname === 'wethenameless.com') {
      return fetch(request);
    }
    return new Response('Not found', { status: 404 });
  },
};
