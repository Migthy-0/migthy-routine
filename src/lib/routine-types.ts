// Types of routine.json schema v1 (contract: docs/routine-contract.md; validator: routine-schema.mjs).

export type AthleteId = 'cesar' | 'mau' | 'clau';

export interface RangeLoad {
  kind: 'range';
  lb: [number, number];
  kg: [number, number];
  perHand?: boolean;
  note?: string;
}
export interface CableLoad {
  kind: 'cable';
  lb21: [number, number];
  kg11: [number, number];
  note?: string;
}
export interface TextLoad {
  kind: 'text';
  primary: string;
  secondary?: string;
}
export type Load = RangeLoad | CableLoad | TextLoad;

export interface Exercise {
  name: string;
  hevy: string;
  alternatives: string[];
  /** Optional sentence with {1}, {2}… placeholders (one per alternative, in order). */
  altText?: string;
  tier: string;
  sets: string;
  rest: string;
  loads: Partial<Record<AthleteId, Load>>;
  /** Loads per alternative name, for the same athletes as `loads`. An alternative may be missing. */
  altLoads?: Record<string, Partial<Record<AthleteId, Load>>>;
}

export interface Day {
  id: string;
  navShort: string;
  navLabel: string;
  badge: string;
  title: string;
  subtitle: string;
  exercises: Exercise[];
}

export interface RuleSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface Routine {
  schema: 1;
  block: {
    id: string;
    eyebrow: string;
    title: string;
    intro: string;
    pageTitle: string;
    description: string;
    footer: string;
  };
  athletes: Array<{ id: AthleteId; name: string }>;
  whyTitle: string;
  why: Array<{ term: string; detail: string }>;
  rules: { title: string; sections: RuleSection[] };
  days: Day[];
}
