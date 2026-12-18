/* OncoGuia: guarda o site no aparelho para abrir sem internet. Gerado por build_pwa.py. */
const VERSION = '87a9808942';
const CACHE = 'oncoguia-' + VERSION;
const FILES = [
 "./",
 "assets/fonts.css",
 "assets/fonts/nunito-latin-400-normal.woff2",
 "assets/fonts/nunito-latin-700-normal.woff2",
 "assets/fonts/nunito-latin-800-normal.woff2",
 "assets/fonts/nunito-latin-900-normal.woff2",
 "assets/fonts/nunito-latin-ext-400-normal.woff2",
 "assets/fonts/nunito-latin-ext-700-normal.woff2",
 "assets/fonts/nunito-latin-ext-800-normal.woff2",
 "assets/fonts/nunito-latin-ext-900-normal.woff2",
 "assets/icons/apple-touch-icon.png",
 "assets/icons/icon-192.png",
 "assets/icons/icon-512.png",
 "assets/icons/icon-maskable-512.png",
 "assets/img/banner.webp",
 "assets/img/farambu.webp",
 "assets/img/logo.webp",
 "assets/tailwind.css",
 "assets/video/farambu-poster.jpg",
 "assets/video/farambu.mp4",
 "index.html",
 "manifest.webmanifest"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(FILES.map((f) => cache.add(new Request(f, { cache: 'reload' }))))
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('oncoguia-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function rangeResponse(request, response) {
  const range = request.headers.get('range');
  if (!range || !response || response.status !== 200) return Promise.resolve(response);
  return response.arrayBuffer().then((buf) => {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    let start = m[1] ? parseInt(m[1], 10) : 0;
    let end = m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
    if (!m[1] && m[2]) { start = Math.max(0, buf.byteLength - parseInt(m[2], 10)); end = buf.byteLength - 1; }
    end = Math.min(end, buf.byteLength - 1);
    return new Response(buf.slice(start, end + 1), {
      status: 206,
      statusText: 'Partial Content',
      headers: {
        'Content-Type': response.headers.get('Content-Type') || 'video/mp4',
        'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
        'Content-Length': String(end - start + 1)
      }
    });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Página principal: tenta a internet por pouco tempo; sem resposta, usa a cópia guardada.
  if (req.mode === 'navigate') {
    event.respondWith(
      Promise.race([
        fetch(req).then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('index.html', copy)); }
          return res;
        }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), 4000))
      ]).catch(() => caches.match('index.html', { ignoreSearch: true }).then((r) => r || caches.match('./')))
    );
    return;
  }

  // Demais arquivos: usa a cópia guardada primeiro.
  event.respondWith(
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((cached) => {
      if (cached) return rangeResponse(req, cached);
      return fetch(req).then((res) => {
        if (res && res.ok && !req.headers.get('range')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      });
    })
  );
});
