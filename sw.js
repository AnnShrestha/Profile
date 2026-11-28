const CACHE_NAME = 'portfolio-cache-v7';
// Paths are relative to this file so the cache works under /Profile/ on GitHub Pages
const urlsToCache = [
    './',
    './index.html',
    './html/projects.html',
    './html/about.html',
    './html/experience.html',
    './html/contact.html',
    './css/sheet.css',
    './js/sheet.js',
    './fonts/old-standard-tt-400-latin.woff2',
    './fonts/old-standard-tt-400-italic-latin.woff2',
    './fonts/barlow-400-latin.woff2',
    './fonts/barlow-600-latin.woff2',
    './fonts/barlow-condensed-600-latin.woff2'
];

// Install event - cache assets
self.addEventListener('install', event => {
    // Take over as soon as installed, so a cache bump reaches visitors on their next load
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(urlsToCache))
            .catch(error => {
                console.error('Cache installation failed:', error);
            })
    );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', event => {
    // Pages go to the network first, so content edits show up without a cache bump;
    // the cached copy is only the offline fallback
    if (event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request)
                .then(response => {
                    if (response.ok) {
                        const responseToCache = response.clone();

                        caches.open(CACHE_NAME)
                            .then(cache => {
                                cache.put(event.request, responseToCache);
                            });
                    }

                    return response;
                })
                .catch(() => caches.match(event.request))
        );
        return;
    }

    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Cache hit - return response
                if (response) {
                    return response;
                }

                return fetch(event.request).then(
                    response => {
                        // Check if we received a valid response
                        if (!response || response.status !== 200 || response.type !== 'basic') {
                            return response;
                        }

                        // Clone the response
                        const responseToCache = response.clone();

                        caches.open(CACHE_NAME)
                            .then(cache => {
                                cache.put(event.request, responseToCache);
                            });

                        return response;
                    }
                );
            })
    );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
    const cacheWhitelist = [CACHE_NAME];

    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheWhitelist.indexOf(cacheName) === -1) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});
