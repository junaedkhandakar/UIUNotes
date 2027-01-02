const CACHE_NAME = 'uiunotes-v2';

const PRECACHE_URLS = [
  './',
  './index.html',
  './DataMining/index.html',
  './DataMining/apriori_rule_generation_notes.html',
  './DataMining/ct-2-sample-ques.html',
  './DataMining/midterm_master_note.html',
  './Mad/index.html',
  './Mad/cse4181_exam_notes.html',
  './Mad/full_exam_solutions.html',
  './Mad/git_js_ts_notes.html',
  './Mad/nestjs_notes.html',
  './Mad/react_native_qna_notes.html',
  './Os%20lab/index.html',
  './Os%20lab/ct_cheatsheet.html',
  './Os%20lab/teachmid.html',
  './Os%20lab/IPC%20and%20Concurrency%20Study%20Notes.html',
  './Vector/index.html',
  './Vector/mid_solve.html',
  './Vector/vector_calculus_ct_notes.html'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
  );
});
