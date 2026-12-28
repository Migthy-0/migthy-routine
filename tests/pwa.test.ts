import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import catalog from '../src/data/catalog.json';
import { manifest, runtimeCaching, thumbnailsCacheName } from '../src/lib/pwa-config';

const publicDir = join(__dirname, '..', 'public');

describe('web manifest', () => {
  it('has the required identity and display fields', () => {
    expect(manifest).toMatchObject({
      name: 'Migthy Routine',
      short_name: 'Rutina',
      lang: 'es',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#0e1116',
      theme_color: '#0e1116',
    });
  });

  it('declares 192, 512 and maskable 512 icons that exist on disk', () => {
    const bySizes = (s: string) => manifest.icons.filter((i) => i.sizes === s);
    expect(bySizes('192x192').length).toBeGreaterThanOrEqual(1);
    expect(bySizes('512x512').length).toBeGreaterThanOrEqual(2);
    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png');
      expect(existsSync(join(publicDir, icon.src)), icon.src).toBe(true);
    }
  });

  it('marks the maskable icon with purpose "maskable"', () => {
    const maskable = manifest.icons.find((i) => i.src === '/icons/icon-maskable-512.png');
    expect(maskable?.purpose).toBe('maskable');
    expect(maskable?.sizes).toBe('512x512');
  });
});

describe('thumbnail runtime caching', () => {
  const rule = runtimeCaching.find((r) => r.options?.cacheName === thumbnailsCacheName)!;
  const test = (url: string) => {
    const pattern = rule.urlPattern as RegExp;
    return pattern.test(url);
  };

  it('exists and is CacheFirst with a dedicated cache', () => {
    expect(rule).toBeDefined();
    expect(rule.handler).toBe('CacheFirst');
    expect(thumbnailsCacheName).toBe('exercise-thumbnails');
  });

  it('matches a real thumbnail URL from the catalog', () => {
    for (const e of catalog.filter((e) => e.imageUrl)) expect(test(e.imageUrl), e.imageUrl).toBe(true);
  });

  it('does not match other origins or paths', () => {
    const name = catalog[0].imageUrl.split('/').pop();
    expect(test(`https://example.com/exercise-thumbnails/${name}`)).toBe(false);
    expect(test(`https://pump-app.s3.eu-west-2.amazonaws.com/other/${name}`)).toBe(false);
    expect(test('https://evil.test/?https://pump-app.s3.eu-west-2.amazonaws.com/exercise-thumbnails/x.jpg')).toBe(false);
    expect(test('http://localhost:4402/')).toBe(false);
  });

  it('accepts opaque responses and bounds expiration', () => {
    expect(rule.options?.cacheableResponse?.statuses).toEqual([0, 200]);
    expect(rule.options?.expiration?.maxEntries).toBe(600);
    expect(rule.options?.expiration?.maxEntries).toBeGreaterThan(catalog.length);
    expect(rule.options?.expiration?.maxAgeSeconds).toBe(30 * 24 * 60 * 60);
  });
});
