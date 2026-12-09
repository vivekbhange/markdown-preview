// Cloudflare Worker entry. Runs only for /api/share* and /s/* (see run_worker_first in wrangler.jsonc);
// every other path is served straight from the static files in dist/.
import { createShare, readShare } from './share.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/api/share' || path === '/api/share/') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
      // Only this site's own pages may create links.
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return new Response('Forbidden', { status: 403 });
      return createShare(request, env);
    }

    const read = path.match(/^\/api\/share\/([^/]+)\/?$/);
    if (read) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return readShare(read[1], env);
    }

    // A short link opens the editor; the page reads the id from the path and the key from the fragment.
    if (/^\/s\/[A-Za-z0-9]{8,16}\/?$/.test(path)) {
      const page = await env.ASSETS.fetch(new Request(new URL('/', url), request));
      const res = new Response(page.body, page);
      res.headers.set('X-Robots-Tag', 'noindex');
      return res;
    }

    return env.ASSETS.fetch(request);
  },
};
