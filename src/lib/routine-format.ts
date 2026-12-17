// Pure formatting helpers: structured routine data -> the visible strings of the page. No DOM, no Astro.
import type { Exercise, Load, RuleSection } from './routine-types';

export interface LoadText {
  primary: string;
  secondary?: string;
  /** Cable loads get the medium-weight style. */
  cable: boolean;
}

const range = ([min, max]: [number, number]) => `${min}–${max}`;

export function formatLoad(load: Load): LoadText {
  switch (load.kind) {
    case 'range':
      return {
        primary: `${range(load.lb)} lb`,
        secondary: `${range(load.kg)} kg${load.perHand ? ' por mano' : ''}${load.note ? ` · ${load.note}` : ''}`,
        cable: false,
      };
    case 'cable':
      return {
        primary: `2:1 · ${range(load.lb21)} lb`,
        secondary: `1:1 · ${range(load.kg11)} kg${load.note ? ` · ${load.note}` : ''}`,
        cable: true,
      };
    case 'text':
      return { primary: load.primary, secondary: load.secondary, cable: false };
  }
}

export const restLabel = (rest: string) => `Descanso ${rest}`;
export const navLabelText = (navLabel: string) => ` · ${navLabel}`;
export const imageAlt = (hevy: string) => `Ejemplo de ${hevy}`;

export type AltPart = { text: string } | { code: string };

/** The "Alternativa: …" line as text and <code> parts (rendered without raw HTML). */
export function altParts(ex: Pick<Exercise, 'alternatives' | 'altText'>): AltPart[] {
  const template =
    ex.altText ?? `Alternativa: {1}${ex.alternatives
      .slice(1)
      .map((_, i) => ` · también {${i + 2}}`)
      .join('')}`;
  const parts: AltPart[] = [];
  for (const piece of template.split(/(\{\d+\})/)) {
    const m = /^\{(\d+)\}$/.exec(piece);
    if (m) parts.push({ code: ex.alternatives[Number(m[1]) - 1] });
    else if (piece) parts.push({ text: piece });
  }
  return parts;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Tiny inline markup: **bold** and *italic*. Everything else is HTML-escaped first, so the result is safe. */
export function inlineMarkup(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

/** Body of the "Reglas del bloque" dialog (after the title): h3 + p / ul per section. */
export function rulesSectionsHtml(sections: RuleSection[]): string {
  return sections
    .map(
      (s) =>
        `<h3>${inlineMarkup(s.heading)}</h3>` +
        (s.paragraphs ?? []).map((p) => `<p>${inlineMarkup(p)}</p>`).join('') +
        (s.bullets ? `<ul>${s.bullets.map((b) => `<li>${inlineMarkup(b)}</li>`).join('')}</ul>` : ''),
    )
    .join('');
}
