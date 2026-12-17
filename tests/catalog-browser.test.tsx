// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import catalog from '../src/data/catalog.json';
import CatalogBrowser from '../src/components/islands/CatalogBrowser';

const items = catalog;
const cards = () => document.querySelectorAll('article');
const search = () => screen.getByLabelText('Buscar ejercicio') as HTMLInputElement;
const status = () => document.querySelector('[aria-live="polite"]') as HTMLElement;

beforeEach(() => window.history.replaceState(null, '', '/catalogo'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
});

describe('CatalogBrowser', () => {
  it('renders all 156 cards, pills with counts and the live count', () => {
    render(<CatalogBrowser items={items} />);
    expect(cards()).toHaveLength(156);
    expect(search().type).toBe('search');
    expect(screen.getByRole('button', { name: /^Todos 156$/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /^Bíceps 27$/ }).getAttribute('aria-pressed')).toBe('false');
    expect(status().textContent).toContain('156');
    const img = cards()[0].querySelector('img')!;
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('alt')).toBe(`Ejemplo de ${items[0].name}`);
    expect(img.getAttribute('width')).toBe('264');
    expect(within(cards()[0] as HTMLElement).getByText(`Términos de búsqueda: ${items[0].searchTerms}`)).toBeTruthy();
  });

  it('typing narrows results, updates count and the URL', () => {
    render(<CatalogBrowser items={items} />);
    fireEvent.change(search(), { target: { value: 'bicep' } });
    expect(cards().length).toBeGreaterThanOrEqual(27);
    expect(cards().length).toBeLessThan(156);
    expect(status().textContent).toContain(String(cards().length));
    expect(window.location.search).toBe('?q=bicep');
  });

  it('a group pill filters and sets aria-pressed', () => {
    render(<CatalogBrowser items={items} />);
    const pill = screen.getByRole('button', { name: /^Bíceps 27$/ });
    fireEvent.click(pill);
    expect(cards()).toHaveLength(27);
    expect(pill.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /^Todos 156$/ }).getAttribute('aria-pressed')).toBe('false');
    expect(decodeURIComponent(window.location.search)).toBe('?g=Bíceps');
    fireEvent.click(screen.getByRole('button', { name: /^Todos 156$/ }));
    expect(cards()).toHaveLength(156);
    expect(window.location.search).toBe('');
  });

  it('no match shows the empty state', () => {
    render(<CatalogBrowser items={items} />);
    fireEvent.change(search(), { target: { value: 'zzzxxyy' } });
    expect(cards()).toHaveLength(0);
    expect(screen.getByText(/No hay ejercicios que coincidan/)).toBeTruthy();
    expect(status().textContent).toContain('0');
  });

  it('restores state from the URL on mount', async () => {
    window.history.replaceState(null, '', '/catalogo?q=curl&g=B%C3%ADceps');
    render(<CatalogBrowser items={items} />);
    expect(await screen.findByRole('button', { name: /^Bíceps 27$/ })).toBeTruthy();
    await vi.waitFor(() => expect(search().value).toBe('curl'));
    expect(screen.getByRole('button', { name: /^Bíceps 27$/ }).getAttribute('aria-pressed')).toBe('true');
    expect([...cards()].every((c) => /curl/i.test(c.textContent!))).toBe(true);
  });

  it('copy button writes the exact catalog name and shows Copiado', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<CatalogBrowser items={items} />);
    const btn = within(cards()[0] as HTMLElement).getByRole('button', { name: /Copiar nombre/ });
    fireEvent.click(btn);
    expect(writeText).toHaveBeenCalledWith(items[0].name);
    await vi.waitFor(() => expect(btn.textContent).toBe('Copiado'));
  });

  it('copy degrades silently without clipboard', () => {
    render(<CatalogBrowser items={items} />);
    const btn = within(cards()[0] as HTMLElement).getByRole('button', { name: /Copiar nombre/ });
    expect(() => fireEvent.click(btn)).not.toThrow();
    expect(btn.textContent).toBe('Copiar nombre');
  });
});
