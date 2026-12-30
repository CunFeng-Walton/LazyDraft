declare const RELEASE_VERSION: string;
declare const PRECACHE_ENTRIES: ReadonlyArray<{ url: string; sha256: string }>;

if (!(self instanceof ServiceWorkerGlobalScope)) throw new Error('Expected service worker context');
const worker: ServiceWorkerGlobalScope = self;
const REGEXR_CACHE_PREFIX = 'ai-regexr:' + worker.registration.scope + ':';
const CACHE_NAME = REGEXR_CACHE_PREFIX + RELEASE_VERSION;
const INSTALL_MARKER = '__RELEASE_COMPLETE__';

const PRECACHE_MAP = new Map<string, string>(PRECACHE_ENTRIES.map(function (entry) {
    return [new URL(entry.url, worker.registration.scope).href, entry.sha256];
}));

async function computeSha256(buffer: ArrayBuffer) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const bytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
}

worker.addEventListener('install', (event) => {
    event.waitUntil(
        (async () => {
            const cache = await caches.open(CACHE_NAME);

            // Fetch and verify every asset before storing
            for (const entry of PRECACHE_ENTRIES) {
                const reqUrl = new URL(entry.url, worker.registration.scope);
                const request = new Request(reqUrl, { cache: 'reload' });
                const response = await fetch(request);
                if (!response.ok) {
                    throw new Error('Failed to fetch ' + entry.url + ': HTTP ' + response.status);
                }
                const buffer = await response.arrayBuffer();
                const actualHash = await computeSha256(buffer);
                if (actualHash !== entry.sha256) {
                    throw new Error('Integrity check failed for ' + entry.url + ': expected ' + entry.sha256 + ', got ' + actualHash);
                }
                await cache.put(request, new Response(buffer, {
                    status: response.status,
                    statusText: response.statusText,
                    headers: response.headers
                }));
            }

            // Verify every expected asset exists in cache
            for (const entry of PRECACHE_ENTRIES) {
                const reqUrl = new URL(entry.url, worker.registration.scope);
                const match = await cache.match(reqUrl.href);
                if (!match) {
                    throw new Error('Verification failed: missing cached asset ' + entry.url);
                }
            }

            // All assets verified; write completion marker
            const markerUrl = new URL(INSTALL_MARKER, worker.registration.scope);
            await cache.put(new Request(markerUrl), new Response('OK', {
                status: 200,
                headers: { 'Content-Type': 'text/plain' }
            }));
            // No skipWaiting: allow current tabs to continue running old version undisturbed.
        })()
    );
});

worker.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            // Default lifecycle: clean up obsolete tool caches belonging to this scope
            const keys = await caches.keys();
            await Promise.all(
                keys.map((key) => {
                    if (key.startsWith(REGEXR_CACHE_PREFIX) && key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            );
            // First claim okay: control unmanaged initial clients immediately
            await worker.clients.claim();
        })()
    );
});

worker.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    const scope = new URL(worker.registration.scope);

    // Only handle requests originating from same origin
    if (url.origin !== scope.origin) return;

    const isNavigation = event.request.mode === 'navigate' &&
        (url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html');

    const requestHref = event.request.url;
    const isKnownAsset = PRECACHE_MAP.has(requestHref);

    // Bypass requests outside tool scope and not in precached release assets
    if (!isNavigation && !isKnownAsset) {
        if (!url.pathname.startsWith(scope.pathname)) return;
    }

    event.respondWith(
        (async () => {
            const cache = await caches.open(CACHE_NAME);

            // Navigations serve index.html (or ./) from release cache
            if (isNavigation) {
                const cachedIndex = (await cache.match(new URL('index.html', scope).href))
                    || (await cache.match(new URL('./', scope).href));
                if (cachedIndex) return cachedIndex;
                return Response.error();
            }

            // Known release assets must come strictly from release cache (no mixed release fallback)
            if (isKnownAsset) {
                const cached = await cache.match(event.request, { ignoreSearch: false });
                if (cached) return cached;
                return Response.error();
            }

            // Arbitrary URLs inside scope: attempt network fetch
            try {
                return await fetch(event.request);
            } catch (_) {
                return Response.error();
            }
        })()
    );
});

worker.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'CHECK_CACHE_STATUS') {
        (async () => {
            try {
                const hasCache = await caches.has(CACHE_NAME);
                if (!hasCache) {
                    event.ports[0]?.postMessage({
                        type: 'CACHE_STATUS',
                        version: RELEASE_VERSION,
                        ready: false
                    });
                    return;
                }
                const cache = await caches.open(CACHE_NAME);
                const marker = await cache.match(new URL(INSTALL_MARKER, worker.registration.scope).href);
                const ready = Boolean(marker && marker.ok);
                event.ports[0]?.postMessage({
                    type: 'CACHE_STATUS',
                    version: RELEASE_VERSION,
                    ready: ready
                });
            } catch (_) {
                event.ports[0]?.postMessage({
                    type: 'CACHE_STATUS',
                    version: RELEASE_VERSION,
                    ready: false
                });
            }
        })();
    }
});
