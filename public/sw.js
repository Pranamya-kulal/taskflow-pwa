self.addEventListener('install', (event) => {
    console.log('Service Worker installing.');
  });
  
  self.addEventListener('fetch', (event) => {
    // This allows the app to load from cache in the future
    event.respondWith(fetch(event.request));
  });