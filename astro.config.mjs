import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import { AstroPWAIntegration } from '@vite-pwa/astro';
import { manifest, runtimeCaching } from './src/lib/pwa-config.ts';

// https://astro.build/config
export default defineConfig({
  integrations: [
    react(),
    AstroPWAIntegration({
      registerType: 'autoUpdate',
      manifest,
      manifestFilename: 'manifest.webmanifest',
      // Base.astro already links the manifest; the SW is registered by the plugin.
      generateSW: {
        globDirectory: 'dist',
        globPatterns: ['**/*.{html,js,css,png,svg}'],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching,
      },
      experimental: { directoryAndTrailingSlashHandler: true },
      devOptions: { enabled: false },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
