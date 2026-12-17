// Pure PWA config, imported by astro.config.mjs and unit-tested.
export const THEME_COLOR = '#0e1116';

export const manifest = {
  name: 'Gym Routine — Rutina de entrenamiento',
  short_name: 'Gym Routine',
  lang: 'es',
  start_url: '/',
  scope: '/',
  display: 'standalone' as const,
  background_color: THEME_COLOR,
  theme_color: THEME_COLOR,
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    {
      src: '/icons/icon-maskable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};

export const thumbnailsCacheName = 'exercise-thumbnails';

export const runtimeCaching = [
  {
    urlPattern: /^https:\/\/pump-app\.s3\.eu-west-2\.amazonaws\.com\/exercise-thumbnails\//,
    handler: 'CacheFirst' as const,
    options: {
      cacheName: thumbnailsCacheName,
      cacheableResponse: { statuses: [0, 200] },
      expiration: { maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60 },
    },
  },
];
