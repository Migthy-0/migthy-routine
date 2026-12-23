// Validator for routine.json schema v1. Plain ESM (no dependencies) so Vitest, Astro and the Node CLIs share it.
// Contract: docs/routine-contract.md. Returns a list of human-readable errors with JSON paths; [] means valid.

export const SCHEMA_VERSION = 1;
export const ATHLETE_IDS = ['cesar', 'mau', 'clau'];
export const DAY_IDS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
export const KG_PER_LB = 0.4536;
export const KG_TOLERANCE = 1.5;

// block.id carries the block's month (the site shows it in the header).
const BLOCK_ID = /^\d{4}-(0[1-9]|1[0-2])(-[a-z0-9]+)+$/;
const REST = /^\d{1,2}:[0-5]\d$/;
const RAW_HTML = /<[a-zA-Z/!]/;

/**
 * Privacy guard: athlete body weights / heights must never reach a public repo. Deliberately narrow so
 * load text like "84–93 kg" (no athlete name in the same string) is never flagged.
 */
export const PRIVACY_PATTERNS = [
  /\b\d{2,3}\s?kg\b.*\b(cesar|mau|clau)\b|\b(cesar|mau|clau)\b.*\(\s*\d{2,3}\s?kg/i,
  /\b(cesar|mau|clau)\b[^.]{0,30}\b(pesa|peso|weighs?)\b[^.]{0,20}\b\d{2,3}\s?(kg|lbs?)\b/i,
  /\b[12][.,]\d{2}\s?m\b|\b1[4-9]\d\s?cm\b/i,
];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const q = (s) => JSON.stringify(s);
const at = (path, key) => (path ? `${path}.${key}` : key);

/**
 * @param {unknown} data parsed routine.json
 * @param {Iterable<string>} catalogNames exact catalog exercise names
 * @returns {string[]} errors; empty when valid
 */
export function validateRoutine(data, catalogNames) {
  const errors = [];
  const err = (path, msg) => errors.push(`${path}: ${msg}`);
  const catalog = new Set(catalogNames);

  const checkKeys = (obj, path, allowed) => {
    for (const k of Object.keys(obj)) if (!allowed.includes(k)) err(at(path, k), 'unknown field');
  };
  const str = (obj, key, path) => {
    if (!isStr(obj[key])) err(at(path, key), 'must be a non-empty string');
  };
  const pair = (value, path) => {
    if (!Array.isArray(value) || value.length !== 2 || !value.every(isNum)) {
      err(path, 'must be [min, max] numbers');
      return false;
    }
    if (value[0] > value[1]) {
      err(path, 'min must be <= max');
      return false;
    }
    return true;
  };

  if (!isObj(data)) return ['(root): must be an object'];
  checkKeys(data, '', ['schema', 'block', 'athletes', 'whyTitle', 'why', 'rules', 'days']);
  if (data.schema !== SCHEMA_VERSION) err('schema', `must be ${SCHEMA_VERSION}`);

  // block
  if (!isObj(data.block)) err('block', 'must be an object');
  else {
    const b = data.block;
    checkKeys(b, 'block', ['id', 'eyebrow', 'title', 'intro', 'pageTitle', 'description', 'footer']);
    for (const k of ['eyebrow', 'title', 'intro', 'pageTitle', 'description', 'footer']) str(b, k, 'block');
    if (typeof b.id !== 'string' || !BLOCK_ID.test(b.id) || b.id.length > 64) {
      err('block.id', 'must be "YYYY-MM-<slug>" in lowercase with month 01-12, like "2026-12-recomp" (the site shows that month)');
    }
  }

  // athletes
  const athleteIds = [];
  if (!Array.isArray(data.athletes) || data.athletes.length === 0) err('athletes', 'must be a non-empty array');
  else {
    data.athletes.forEach((a, i) => {
      const p = `athletes[${i}]`;
      if (!isObj(a)) return err(p, 'must be an object');
      checkKeys(a, p, ['id', 'name']);
      str(a, 'name', p);
      if (!ATHLETE_IDS.includes(a.id)) err(`${p}.id`, `must be one of ${ATHLETE_IDS.join(', ')} (lowercase)`);
      else if (athleteIds.includes(a.id)) err(`${p}.id`, `duplicate athlete id ${q(a.id)}`);
      else athleteIds.push(a.id);
    });
  }

  // why dialog
  str(data, 'whyTitle', '');
  if (!Array.isArray(data.why) || data.why.length === 0) err('why', 'must be a non-empty array');
  else
    data.why.forEach((w, i) => {
      const p = `why[${i}]`;
      if (!isObj(w)) return err(p, 'must be an object');
      checkKeys(w, p, ['term', 'detail']);
      str(w, 'term', p);
      str(w, 'detail', p);
    });

  // rules dialog
  if (!isObj(data.rules)) err('rules', 'must be an object');
  else {
    checkKeys(data.rules, 'rules', ['title', 'sections']);
    str(data.rules, 'title', 'rules');
    if (!Array.isArray(data.rules.sections) || data.rules.sections.length === 0) err('rules.sections', 'must be a non-empty array');
    else
      data.rules.sections.forEach((s, i) => {
        const p = `rules.sections[${i}]`;
        if (!isObj(s)) return err(p, 'must be an object');
        checkKeys(s, p, ['heading', 'paragraphs', 'bullets']);
        str(s, 'heading', p);
        for (const k of ['paragraphs', 'bullets']) {
          if (s[k] === undefined) continue;
          if (!Array.isArray(s[k]) || s[k].length === 0 || !s[k].every(isStr)) err(`${p}.${k}`, 'must be a non-empty array of non-empty strings');
        }
        if (s.paragraphs === undefined && s.bullets === undefined) err(p, 'needs "paragraphs" and/or "bullets"');
      });
  }

  // days
  if (!Array.isArray(data.days) || data.days.length === 0) err('days', 'must be a non-empty array');
  else {
    const seenDays = new Set();
    data.days.forEach((d, i) => {
      const p = `days[${i}]`;
      if (!isObj(d)) return err(p, 'must be an object');
      checkKeys(d, p, ['id', 'navShort', 'navLabel', 'badge', 'title', 'subtitle', 'exercises']);
      for (const k of ['navShort', 'navLabel', 'badge', 'title', 'subtitle']) str(d, k, p);
      if (!DAY_IDS.includes(d.id)) err(`${p}.id`, `must be one of ${DAY_IDS.join(', ')}`);
      else if (seenDays.has(d.id)) err(`${p}.id`, `duplicate day id ${q(d.id)}`);
      else seenDays.add(d.id);
      if (!Array.isArray(d.exercises) || d.exercises.length === 0) return err(`${p}.exercises`, 'must be a non-empty array');

      const seenNames = new Set();
      d.exercises.forEach((ex, j) => {
        const ep = `${p}.exercises[${j}]`;
        if (!isObj(ex)) return err(ep, 'must be an object');
        checkKeys(ex, ep, ['name', 'hevy', 'alternatives', 'altText', 'tier', 'sets', 'rest', 'loads', 'altLoads']);
        for (const k of ['name', 'tier', 'sets']) str(ex, k, ep);
        if (isStr(ex.name)) {
          if (seenNames.has(ex.name)) err(`${ep}.name`, `duplicate exercise name ${q(ex.name)} in day ${q(d.id)}`);
          seenNames.add(ex.name);
        }
        if (typeof ex.rest !== 'string' || !REST.test(ex.rest)) err(`${ep}.rest`, 'must match M:SS (e.g. "2:15")');
        if (!isStr(ex.hevy)) err(`${ep}.hevy`, 'must be a non-empty string');
        else if (!catalog.has(ex.hevy)) err(`${ep}.hevy`, `${q(ex.hevy)} is not in the exercise catalog`);
        if (!Array.isArray(ex.alternatives) || ex.alternatives.length === 0) err(`${ep}.alternatives`, 'must be a non-empty array');
        else
          ex.alternatives.forEach((alt, k) => {
            const ap = `${ep}.alternatives[${k}]`;
            if (!isStr(alt)) err(ap, 'must be a non-empty string');
            else if (!catalog.has(alt)) err(ap, `${q(alt)} is not in the exercise catalog`);
            else if (alt === ex.hevy) err(ap, 'must differ from "hevy"');
          });
        if (ex.altText !== undefined) {
          const n = Array.isArray(ex.alternatives) ? ex.alternatives.length : 0;
          const found = isStr(ex.altText) ? (ex.altText.match(/\{\d+\}/g) ?? []) : null;
          const want = Array.from({ length: n }, (_, k) => `{${k + 1}}`);
          if (!found || found.join() !== want.join()) {
            err(`${ep}.altText`, `must be a string containing ${want.join(', ') || 'a placeholder per alternative'} once each, in order`);
          }
        }
        checkLoads(ex.loads, `${ep}.loads`, d.id);
        if (ex.altLoads !== undefined) checkAltLoads(ex, `${ep}.altLoads`);
      });
    });
  }

  function checkLoads(loads, path, dayId) {
    if (!isObj(loads)) return err(path, 'must be an object keyed by athlete id');
    const keys = Object.keys(loads);
    if (keys.length === 0) return err(path, 'must have at least one athlete');
    for (const k of keys) if (!athleteIds.includes(k)) err(`${path}.${k}`, 'unknown athlete id (not in athletes)');
    if (dayId !== 'sabado') {
      for (const id of athleteIds) if (!(id in loads)) err(path, `missing load for athlete ${q(id)}`);
    }
    for (const k of keys) if (athleteIds.includes(k)) checkLoad(loads[k], `${path}.${k}`);
  }

  function checkAltLoads({ altLoads, alternatives, loads }, path) {
    if (!isObj(altLoads)) return err(path, 'must be an object keyed by alternative name');
    for (const [name, byAthlete] of Object.entries(altLoads)) {
      const p = `${path}.${name}`;
      if (!Array.isArray(alternatives) || !alternatives.includes(name)) err(p, 'is not in this exercise\'s "alternatives"');
      if (!isObj(byAthlete)) {
        err(p, 'must be an object keyed by athlete id');
        continue;
      }
      const known = [];
      for (const [id, load] of Object.entries(byAthlete)) {
        if (!athleteIds.includes(id)) err(`${p}.${id}`, 'unknown athlete id (not in athletes)');
        else {
          known.push(id);
          checkLoad(load, `${p}.${id}`);
        }
      }
      if (!isObj(loads)) continue;
      const want = athleteIds.filter((id) => id in loads);
      if (known.length !== want.length || !want.every((id) => known.includes(id))) {
        err(p, `must have the same athletes as "loads" (${want.join(', ')})`);
      }
    }
  }

  function checkLoad(load, path) {
    if (!isObj(load)) return err(path, 'must be an object');
    if (load.kind === 'range') {
      checkKeys(load, path, ['kind', 'lb', 'kg', 'perHand', 'note']);
      const lbOk = pair(load.lb, `${path}.lb`);
      const kgOk = pair(load.kg, `${path}.kg`);
      if (lbOk && kgOk) {
        for (const i of [0, 1]) {
          if (Math.abs(load.lb[i] * KG_PER_LB - load.kg[i]) > KG_TOLERANCE) {
            err(`${path}.kg[${i}]`, `${load.kg[i]} kg is not consistent with ${load.lb[i]} lb (expected about ${(load.lb[i] * KG_PER_LB).toFixed(1)} kg, tolerance ${KG_TOLERANCE})`);
          }
        }
      }
      if (load.perHand !== undefined && typeof load.perHand !== 'boolean') err(`${path}.perHand`, 'must be a boolean');
      if (load.note !== undefined && !isStr(load.note)) err(`${path}.note`, 'must be a non-empty string');
    } else if (load.kind === 'cable') {
      checkKeys(load, path, ['kind', 'lb21', 'kg11', 'note']);
      pair(load.lb21, `${path}.lb21`);
      pair(load.kg11, `${path}.kg11`);
      if (load.note !== undefined && !isStr(load.note)) err(`${path}.note`, 'must be a non-empty string');
    } else if (load.kind === 'text') {
      checkKeys(load, path, ['kind', 'primary', 'secondary']);
      str(load, 'primary', path);
      if (load.secondary !== undefined && !isStr(load.secondary)) err(`${path}.secondary`, 'must be a non-empty string');
    } else {
      err(`${path}.kind`, 'must be "range", "cable" or "text"');
    }
  }

  // Cross-cutting string checks: no raw HTML, no athlete body weight / height anywhere in the file.
  walkStrings(data, '', (path, s) => {
    if (RAW_HTML.test(s)) err(path, 'raw HTML is not allowed (use **bold** / *italic*)');
    if (PRIVACY_PATTERNS.some((re) => re.test(s))) {
      err(path, 'looks like an athlete body weight or height; routine files must not contain them');
    }
  });

  return errors;
}

function walkStrings(value, path, visit) {
  if (typeof value === 'string') visit(path, value);
  else if (Array.isArray(value)) value.forEach((v, i) => walkStrings(v, `${path}[${i}]`, visit));
  else if (isObj(value)) for (const [k, v] of Object.entries(value)) walkStrings(v, path ? `${path}.${k}` : k, visit);
}
