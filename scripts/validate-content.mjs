// Validates schemas and campaign packs listed in schemas/index.json and campaigns/index.json.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const STATS = new Set(['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA', 'varies', 'none']);
const errors = [];
const fail = (file, id, msg) => errors.push(`${file}${id ? ` [${id}]` : ''}: ${msg}`);

function load(file) {
  try {
    return JSON.parse(readFileSync(join(root, file), 'utf8').replace(/^﻿/, ''));
  } catch (e) {
    fail(file, null, `cannot read/parse: ${e.message}`);
    return null;
  }
}

function requireKeys(obj, keys, file, id) {
  for (const k of keys) if (obj[k] === undefined || obj[k] === null) fail(file, id, `missing key "${k}"`);
}

// Returns only object items; a null/non-object item is a clean FAIL instead of a TypeError.
function items(list, file, what) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) { fail(file, what, 'not an array'); return []; }
  return list.filter((x, i) => {
    const ok = x !== null && typeof x === 'object' && !Array.isArray(x);
    if (!ok) fail(file, what, `item ${i} is not an object`);
    return ok;
  });
}

// Fails on duplicate ids within and across the given lists.
function uniqueIds(lists, file, what) {
  const seen = new Set();
  for (const item of lists.flat()) {
    if (seen.has(item.id)) fail(file, item.id, `duplicate ${what} id`);
    seen.add(item.id);
  }
}

const nonEmpty = (s) => typeof s === 'string' && s.trim() !== '';

const REQUIRED_MOVES = {
  hack_and_slash: 'STR', volley: 'DEX', defy_danger: 'varies', defend: 'CON', spout_lore: 'INT',
  discern_realities: 'WIS', parley: 'CHA', aid_or_interfere: 'none', last_breath: 'none',
};
const REQUIRED_GM_MOVES = [
  'show_signs', 'deal_damage', 'use_up_resources', 'turn_move_back', 'separate_them', 'give_opportunity',
  'show_downside', 'offer_cost', 'tell_requirements', 'reveal_truth', 'use_location_move', 'put_in_spot',
];
const REQUIRED_PREGENS = ['fighter', 'thief', 'cleric', 'wizard'];

function checkDungeonWorld(s, file) {
  requireKeys(s, ['id', 'title', 'version', 'license', 'attribution', 'moves', 'gm_moves', 'damage', 'pregens'], file, s.id);
  const moves = items(s.moves, file, 'moves');
  const gmMoves = items(s.gm_moves, file, 'gm_moves');
  const pregens = items(s.pregens, file, 'pregens');
  uniqueIds([moves], file, 'move');
  uniqueIds([gmMoves], file, 'gm_move');
  uniqueIds([pregens], file, 'pregen');
  for (const [id, stat] of Object.entries(REQUIRED_MOVES)) {
    const m = moves.find((x) => x.id === id);
    if (!m) fail(file, id, 'required move is missing');
    else if (m.stat !== stat) fail(file, id, `stat is "${m.stat}", expected "${stat}"`);
  }
  for (const id of REQUIRED_GM_MOVES) if (!gmMoves.some((x) => x.id === id)) fail(file, id, 'required GM move is missing');
  for (const id of REQUIRED_PREGENS) if (!pregens.some((x) => x.id === id)) fail(file, id, 'required pregen is missing');
  for (const m of moves) {
    requireKeys(m, ['id', 'name', 'description', 'stat', 'outcomes'], file, m.id);
    if (!STATS.has(m.stat)) fail(file, m.id, `invalid stat "${m.stat}"`);
    for (const t of ['strong', 'weak', 'miss']) if (!nonEmpty(m.outcomes?.[t])) fail(file, m.id, `empty outcome "${t}"`);
  }
  for (const g of gmMoves) requireKeys(g, ['id', 'name', 'description'], file, g.id);
  for (const k of ['minor', 'normal', 'severe']) if (!nonEmpty(s.damage?.[k])) fail(file, 'damage', `missing "${k}"`);
  for (const p of pregens) {
    requireKeys(p, ['id', 'class_name', 'name', 'stats', 'max_hp', 'look', 'damage_die', 'armor', 'alignment', 'gear', 'bonds', 'class_moves'], file, p.id);
    if (!Number.isInteger(p.max_hp) || p.max_hp <= 0) fail(file, p.id, `max_hp "${p.max_hp}" is not a positive integer`);
    if (!Number.isInteger(p.armor) || p.armor < 0) fail(file, p.id, `armor "${p.armor}" is not a non-negative integer`);
    if (!nonEmpty(p.damage_die)) fail(file, p.id, 'damage_die must be non-empty');
    if (!p.alignment || !nonEmpty(p.alignment.name) || !nonEmpty(p.alignment.description)) fail(file, p.id, 'alignment needs name and description');
    if (!Array.isArray(p.gear) || p.gear.length === 0) fail(file, p.id, 'gear must be a non-empty array');
    if (!Array.isArray(p.bonds) || p.bonds.length === 0) fail(file, p.id, 'bonds must be a non-empty array');
    for (const cm of items(p.class_moves, file, `${p.id}.class_moves`)) requireKeys(cm, ['name', 'description'], file, p.id);
    for (const st of ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'])
      if (!Number.isInteger(p.stats?.[st])) fail(file, p.id, `stat "${st}" is not an integer`);
  }
}

// Mirrors logos-core rules_engine.check_resolution so a bad file fails here, before any table loads it.
const HELPERS = new Set(['sum', 'min', 'max', 'len', 'count', 'sum_ge', 'count_ge']);
const WORDS = new Set(['and', 'or', 'not', 'if', 'else', 'true', 'false', 'True', 'False']);
const TOKEN = /\s*(\/\/|==|!=|<=|>=|[-+*/%<>(),]|\d+|[A-Za-z_]\w*)/y;

function checkFormula(text, names, file, where, lists = new Set()) {
  if (!nonEmpty(text) || text.length > 300) return fail(file, where, 'formula must be a non-empty string of at most 300 characters');
  const toks = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(text);
    if (!m) { if (text.slice(at).trim()) return fail(file, where, `cannot read formula at "${text.slice(at, at + 10)}"`); break; }
    toks.push(m[1]);
  }
  toks.forEach((t, i) => {
    if (t === '*' && toks[i + 1] === '*') fail(file, where, '** is not allowed in formulas');
    if (!/^[A-Za-z_]/.test(t) || WORDS.has(t)) return;
    if (HELPERS.has(t)) { if (toks[i + 1] !== '(') fail(file, where, `helper "${t}" must be called`); return; }
    if (!names.has(t)) return fail(file, where, `unknown name "${t}"`);
    if (lists.has(t) && !(['(', ','].includes(toks[i - 1]) && [')', ','].includes(toks[i + 1]))) fail(file, where, `dice "${t}" must be wrapped in a helper such as sum(${t})`);
  });
}

function checkResolution(r, file) {
  const where = 'resolution';
  if (!r || typeof r !== 'object' || Array.isArray(r)) return fail(file, where, 'must be an object');
  const inputs = r.inputs ?? {};
  for (const [k, b] of Object.entries(inputs))
    if (!isInt(b?.min) || !isInt(b?.max) || b.min > b.max) fail(file, `${where}.inputs.${k}`, 'needs integer min <= max');
  const inputNames = new Set([...Object.keys(inputs), 'modifier']);
  const dice = r.dice && typeof r.dice === 'object' ? r.dice : {};
  if (!Object.keys(dice).length) fail(file, where, 'dice must name at least one roll');
  for (const [k, spec] of Object.entries(dice)) {
    if (inputNames.has(k) || HELPERS.has(k) || WORDS.has(k) || k === 'total') fail(file, `${where}.dice.${k}`, 'name clashes with another name');
    if (typeof spec === 'string') {
      const m = /^(\d{0,2})d(\d{1,4})$/.exec(spec);
      if (!m || +(m[1] || 1) < 1 || +(m[1] || 1) > 50 || +m[2] < 1 || +m[2] > 1000) fail(file, `${where}.dice.${k}`, 'dice must be NdS with N 1-50 and S 1-1000');
    } else if (spec && typeof spec === 'object' && !Array.isArray(spec) && isInt(spec.sides) && spec.sides >= 1 && spec.sides <= 1000) {
      for (const dk of Object.keys(spec))
        if (!['count', 'sides', 'face_values'].includes(dk)) fail(file, `${where}.dice.${k}`, `unknown dice key "${dk}"`);
      if (spec.count === undefined) fail(file, `${where}.dice.${k}`, 'dice object requires "count"');
      else checkFormula(spec.count, inputNames, file, `${where}.dice.${k}.count`);
      if (spec.face_values !== undefined) {
        const fv = spec.face_values;
        if (!fv || typeof fv !== 'object' || Array.isArray(fv)) {
          fail(file, `${where}.dice.${k}.face_values`, 'face_values must be an object');
        } else {
          for (const [face, mapped] of Object.entries(fv)) {
            if (!/^\d+$/.test(face) || +face < 1 || +face > spec.sides || !isInt(mapped) || mapped < -100 || mapped > 1000)
              fail(file, `${where}.dice.${k}.face_values`, `invalid face_values entry "${face}": ${mapped}`);
          }
        }
      }
    } else fail(file, `${where}.dice.${k}`, 'dice must be "NdS" or {"count": formula, "sides": S}');
  }
  const lists = new Set(Object.keys(dice));
  const base = new Set([...inputNames, ...lists]);
  const withTotal = new Set([...base, 'total']);
  checkFormula(r.total, base, file, `${where}.total`, lists);
  const tiers = items(r.tiers, file, `${where}.tiers`);
  if (!tiers.length) fail(file, where, 'tiers must be a non-empty list');
  uniqueIds([tiers], file, 'tier');
  for (const t of tiers) {
    if (!nonEmpty(t.id)) fail(file, `${where}.tiers`, 'tier needs an id');
    checkFormula(t.when, withTotal, file, `${where}.tiers.${t.id}`, lists);
  }
  if (tiers.length && !['true', 'True'].includes(String(tiers.at(-1).when).trim())) fail(file, where, 'the last tier must be the catch-all "true"');
  for (const [i, s] of items(r.shifts, file, `${where}.shifts`).entries()) {
    if (!isInt(s.by)) fail(file, `${where}.shifts[${i}]`, 'shift needs an integer "by"');
    checkFormula(s.when, withTotal, file, `${where}.shifts[${i}]`, lists);
  }
  const triggers = r.triggers ?? {};
  if (triggers && (typeof triggers !== 'object' || Array.isArray(triggers))) fail(file, `${where}.triggers`, 'triggers must be an object');
  else {
    for (const [tname, texpr] of Object.entries(triggers)) {
      checkFormula(texpr, withTotal, file, `${where}.triggers.${tname}`, lists);
    }
  }
  return tiers.map((t) => t.id);
}

function checkBaseSystem(s, file) {
  requireKeys(s, ['id', 'title', 'version', 'license', 'attribution', 'moves', 'gm_moves', 'pregens'], file, s.id);
  const moves = items(s.moves, file, 'moves');
  const gmMoves = items(s.gm_moves, file, 'gm_moves');
  const pregens = items(s.pregens, file, 'pregens');
  uniqueIds([moves], file, 'move');
  uniqueIds([gmMoves], file, 'gm_move');
  uniqueIds([pregens], file, 'pregen');
  if (!gmMoves.length) fail(file, 'gm_moves', 'must be non-empty');
  if (!pregens.length) fail(file, 'pregens', 'must be non-empty');
  for (const m of moves) {
    requireKeys(m, ['id', 'name', 'description'], file, m.id);
    if (!nonEmpty(m.description)) fail(file, m.id, 'empty description');
    if (m.outcomes && typeof m.outcomes === 'object' && !Array.isArray(m.outcomes)) {
      for (const [k, v] of Object.entries(m.outcomes)) if (!nonEmpty(v)) fail(file, m.id, `empty outcome "${k}"`);
    }
  }
  for (const g of gmMoves) {
    requireKeys(g, ['id', 'name', 'description'], file, g.id);
    if (!nonEmpty(g.description)) fail(file, g.id, 'empty gm_move description');
  }
  for (const p of pregens) {
    requireKeys(p, ['id', 'name', 'class_name', 'stats'], file, p.id);
  }
}

const PF2E_DEGREES =['critical_success', 'success', 'failure', 'critical_failure'];
const PF2E_ATTRS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const PF2E_REQUIRED_MOVES = ['strike', 'stride', 'step', 'recall_knowledge', 'seek', 'cast_a_spell', 'saving_throw', 'recovery_check'];
const PF2E_REQUIRED_PREGENS = ['fighter', 'rogue', 'cleric', 'wizard'];
const isInt = Number.isInteger;

function checkPf2e(s, file) {
  requireKeys(s, ['id', 'title', 'version', 'license', 'attribution', 'resolution', 'dcs', 'encounter', 'conditions', 'skills', 'moves', 'gm_moves', 'pregens'], file, s.id);
  const moves = items(s.moves, file, 'moves');
  const pregens = items(s.pregens, file, 'pregens');
  const gmMoves = items(s.gm_moves, file, 'gm_moves');
  uniqueIds([moves], file, 'move');
  uniqueIds([pregens], file, 'pregen');
  uniqueIds([gmMoves], file, 'gm_move');
  uniqueIds([items(s.conditions, file, 'conditions')], file, 'condition');
  if (JSON.stringify((s.resolution?.tiers ?? []).map((t) => t?.id)) !== JSON.stringify(PF2E_DEGREES)) fail(file, 'resolution', `tiers must be ${PF2E_DEGREES.join(', ')}`);
  for (const id of PF2E_REQUIRED_MOVES) if (!moves.some((m) => m.id === id)) fail(file, id, 'required move is missing');
  for (const id of PF2E_REQUIRED_PREGENS) if (!pregens.some((p) => p.id === id)) fail(file, id, 'required pregen is missing');
  const statOk = (st) => ['attack', 'spell', 'varies', 'none'].includes(st) || st in (s.skills ?? {});
  for (const m of moves) {
    requireKeys(m, ['id', 'name', 'description', 'stat', 'actions', 'outcomes'], file, m.id);
    if (!statOk(m.stat)) fail(file, m.id, `stat "${m.stat}" is not a skill or attack/spell/varies/none`);
    for (const d of PF2E_DEGREES) if (!nonEmpty(m.outcomes?.[d])) fail(file, m.id, `empty outcome "${d}"`);
  }
  for (const g of gmMoves) requireKeys(g, ['id', 'name', 'description'], file, g.id);
  for (const p of pregens) {
    requireKeys(p, ['id', 'class_name', 'name', 'level', 'ancestry', 'background', 'stats', 'max_hp', 'ac', 'speed', 'perception', 'saves', 'skills', 'strikes', 'feats', 'look'], file, p.id);
    for (const k of ['level', 'max_hp', 'ac', 'speed']) if (!isInt(p[k]) || p[k] <= 0) fail(file, p.id, `${k} "${p[k]}" is not a positive integer`);
    for (const st of PF2E_ATTRS) if (!isInt(p.stats?.[st])) fail(file, p.id, `attribute "${st}" is not an integer`);
    for (const sv of ['fortitude', 'reflex', 'will']) if (!isInt(p.saves?.[sv])) fail(file, p.id, `save "${sv}" is not an integer`);
    for (const st of items(p.strikes, file, `${p.id}.strikes`)) {
      requireKeys(st, ['name', 'attack', 'damage'], file, p.id);
      if (!isInt(st.attack)) fail(file, p.id, `strike "${st.name}" attack is not an integer`);
    }
  }
}

// Stat blocks, encounters and subsystems are optional; when present every reference must resolve.
function checkEncounters(p, file, locs) {
  const creatures = items(p.creatures, file, 'creatures');
  const hazards = items(p.hazards, file, 'hazards');
  const encounters = items(p.encounters, file, 'encounters');
  uniqueIds([creatures], file, 'creature');
  uniqueIds([hazards], file, 'hazard');
  uniqueIds([encounters, items(p.subsystems, file, 'subsystems')], file, 'encounter/subsystem');
  for (const c of creatures) {
    requireKeys(c, ['id', 'name', 'level', 'perception', 'ac', 'saves', 'hp', 'speed', 'strikes'], file, c.id);
    for (const k of ['level', 'perception', 'ac', 'hp']) if (!isInt(c[k])) fail(file, c.id, `${k} is not an integer`);
  }
  for (const h of hazards) requireKeys(h, ['id', 'name', 'level', 'complexity', 'disable', 'trigger', 'effect'], file, h.id);
  const cids = new Set(creatures.map((c) => c.id));
  const hids = new Set(hazards.map((h) => h.id));
  for (const e of encounters) {
    requireKeys(e, ['id', 'name', 'location_id', 'threat', 'xp', 'creatures'], file, e.id);
    if (!locs.has(e.location_id)) fail(file, e.id, `unknown location_id "${e.location_id}"`);
    for (const c of items(e.creatures, file, `${e.id}.creatures`)) {
      if (!cids.has(c.creature_id)) fail(file, e.id, `unknown creature_id "${c.creature_id}"`);
      if (!isInt(c.count) || c.count <= 0) fail(file, e.id, `count for "${c.creature_id}" is not a positive integer`);
    }
    for (const h of e.hazards ?? []) if (!hids.has(h)) fail(file, e.id, `unknown hazard "${h}"`);
  }
  for (const sub of items(p.subsystems, file, 'subsystems')) {
    requireKeys(sub, ['id', 'name', 'type', 'goal', 'checks', 'results'], file, sub.id);
    if (sub.location_id && !locs.has(sub.location_id)) fail(file, sub.id, `unknown location_id "${sub.location_id}"`);
  }
}

function checkPack(p, file, schemaIds) {
  requireKeys(p, ['id', 'title', 'system_id', 'license', 'opening_scene', 'locations', 'npcs', 'threats', 'gm_notes'], file, p.id);
  if (p.player_intro !== undefined && p.player_intro !== null) {
    requireKeys(p.player_intro, ['tagline', 'premise', 'whats_at_stake', 'how_to_play'], file, 'player_intro');
  }
  if (!schemaIds.has(p.system_id)) fail(file, p.id, `system_id "${p.system_id}" is not an indexed schema`);
  const locations = items(p.locations, file, 'locations');
  const npcs = items(p.npcs, file, 'npcs');
  const threats = items(p.threats, file, 'threats');
  uniqueIds([locations, npcs, threats], file, 'pack entity');
  const known = new Set([...locations, ...npcs, ...threats].map((x) => x.id));
  const locs = new Set(locations.map((x) => x.id));
  const os = p.opening_scene ?? {};
  requireKeys(os, ['location_id', 'title', 'summary', 'entity_ids'], file, 'opening_scene');
  if (!locs.has(os.location_id)) fail(file, 'opening_scene', `unknown location_id "${os.location_id}"`);
  for (const e of os.entity_ids ?? []) if (!known.has(e)) fail(file, 'opening_scene', `unknown entity_id "${e}"`);
  for (const l of locations) requireKeys(l, ['id', 'name', 'description'], file, l.id);
  for (const n of npcs) requireKeys(n, ['id', 'name', 'description', 'wants'], file, n.id);
  for (const t of threats) requireKeys(t, ['id', 'text'], file, t.id);
  checkEncounters(p, file, locs);
}

const schemaIndex = load('schemas/index.json');
const campIndex = load('campaigns/index.json');
const schemaIds = new Set();
let schemaCount = 0;
let campCount = 0;

for (const entry of items(schemaIndex?.schemas, 'schemas/index.json', 'schemas')) {
  schemaIds.add(entry.id);
  const file = entry.schema_file;
  if (!file) { fail('schemas/index.json', entry.id, 'missing schema_file'); continue; }
  const s = load(file);
  if (!s) continue;
  schemaCount++;
  if (s.id !== entry.id) fail(file, entry.id, `id mismatch "${s.id}"`);
  if (entry.moves_count !== s.moves?.length) fail('schemas/index.json', entry.id, `moves_count ${entry.moves_count} but ${file} has ${s.moves?.length} moves`);
  // Any system with rules: move outcomes must be keyed by exactly its tier ids.
  for (const [k, v] of Object.entries(s.stats ?? {})) if (!nonEmpty(v)) fail(file, `stats.${k}`, 'needs a short description');
  const defenses = s.defenses ?? {};
  for (const [k, f] of Object.entries(defenses)) checkFormula(f, new Set(['value', 'actor', 'tn_base']), file, `defenses.${k}`);
  const gmMoveIds = new Set(items(s.gm_moves, file, 'gm_moves').map((g) => g.id));
  for (const t of items(s.resolution?.tiers, file, 'resolution.tiers')) {
    if (t.gm !== undefined) {
      if (!['soft', 'hard'].includes(t.gm?.style) || !nonEmpty(t.gm?.fallback)) fail(file, `resolution.tiers.${t.id}`, 'gm needs style soft|hard and a fallback');
      else if (!gmMoveIds.has(t.gm.fallback)) fail(file, `resolution.tiers.${t.id}`, `unknown fallback GM move "${t.gm.fallback}"`);
    }
  }
  for (const m of items(s.moves, file, 'moves')) {
    if (m.against !== undefined && !isInt(m.against) && m.against !== 'dc' && !(m.against in defenses)) fail(file, m.id, `against "${m.against}" is not a number, "dc" or a defense`);
    if (m.against === 'dc' && !s.dcs?.by_level) fail(file, m.id, 'against "dc" needs dcs.by_level');
  }
  const tierSet = new Set((s.resolution?.tiers ?? []).map((t) => t?.id));
  const moveIds = new Set(items(s.moves, file, 'moves').map((m) => m.id));
  const inputs = new Set(Object.keys(s.resolution?.inputs ?? {}));
  for (const m of items(s.moves, file, 'moves')) {
    for (const [tier, e] of Object.entries(m.effects ?? {})) {
      if (!tierSet.has(tier)) fail(file, m.id, `effects tier "${tier}" is not a resolution tier`);
      if (e?.damage !== 'weapon' || (e.multiplier !== undefined && (!isInt(e.multiplier) || e.multiplier < 1 || e.multiplier > 4))) fail(file, m.id, 'effects need damage "weapon" and an optional multiplier 1-4');
    }
    if (m.dc_formula !== undefined) checkFormula(m.dc_formula, inputs, file, `${m.id}.dc_formula`);
    if (m.stats !== undefined && (!Array.isArray(m.stats) || !m.stats.every(nonEmpty))) fail(file, m.id, 'stats must be a list of stat names');
  }
  const hp = s.hero_points;
  if (hp !== undefined) {
    if (!isInt(hp.start) || !isInt(hp.max) || hp.start < 0 || hp.start > hp.max) fail(file, 'hero_points', 'needs integers 0 <= start <= max');
    if (hp.reroll && (!isInt(hp.reroll.cost) || hp.reroll.cost < 1 || !Array.isArray(hp.reroll.on) || !hp.reroll.on.every((t) => tierSet.has(t))))
      fail(file, 'hero_points.reroll', 'needs a positive cost and "on" listing resolution tiers');
    const clears = hp.heroic_recovery?.clears;
    if (hp.heroic_recovery && clears !== s.encounter_rules?.zero_hp?.condition) fail(file, 'hero_points.heroic_recovery', `clears "${clears}" is not the zero_hp condition`);
  }
  const er = s.encounter_rules;
  if (er !== undefined) {
    if (!isInt(er.actions_per_turn) || er.actions_per_turn < 1) fail(file, 'encounter_rules', 'actions_per_turn must be a positive integer');
    for (const k of ['attack_input', 'agile_input']) if (er[k] !== undefined && !inputs.has(er[k])) fail(file, 'encounter_rules', `${k} "${er[k]}" is not a resolution input`);
    const rec = er.recovery;
    if (rec) {
      if (!moveIds.has(rec.move)) fail(file, 'encounter_rules.recovery', `unknown move "${rec.move}"`);
      if (!inputs.has(rec.input)) fail(file, 'encounter_rules.recovery', `input "${rec.input}" is not a resolution input`);
      for (const t of Object.keys(rec.change ?? {})) if (!tierSet.has(t)) fail(file, 'encounter_rules.recovery', `change tier "${t}" is not a resolution tier`);
    }
    for (const id of er.foe_turn ?? []) if (!moveIds.has(id)) fail(file, 'encounter_rules.foe_turn', `unknown move "${id}"`);
  }
  if (s.resolution !== undefined) {
    const tierIds = checkResolution(s.resolution, file) ?? [];
    // A move may carry its own rules (the 5e SRD's Attack: a natural 20 always hits). It must take the same inputs
    // and give the same tiers as the system, so callers, outcome text, effects and recovery keep working.
    const inputKeys = JSON.stringify(Object.keys(s.resolution.inputs ?? {}).sort());
    for (const m of items(s.moves, file, 'moves')) {
      if (m.resolution === undefined) continue;
      const own = checkResolution(m.resolution, `${file} ${m.id}`) ?? [];
      if (JSON.stringify(own) !== JSON.stringify(tierIds)) fail(file, `${m.id}.resolution`, `tiers must be ${tierIds.join(', ')}, as in the system`);
      if (JSON.stringify(Object.keys(m.resolution.inputs ?? {}).sort()) !== inputKeys) fail(file, `${m.id}.resolution`, 'inputs must match the system resolution inputs');
    }
    for (const m of items(s.moves, file, 'moves')) {
      if (m.outcomes === undefined) continue;
      const keys = Object.keys(m.outcomes ?? {});
      if (keys.length !== tierIds.length || !tierIds.every((t) => keys.includes(t))) fail(file, m.id, `outcomes must be keyed by the tiers ${tierIds.join(', ')}`);
    }
  }
  checkBaseSystem(s, file);
  if (entry.id === 'dungeon_world_v1') checkDungeonWorld(s, file);
  if (entry.id === 'pf2e_v1') checkPf2e(s, file);
}

// Every schema file on disk must be listed, or Pages serves it with no catalog entry.
const listed = new Set(items(schemaIndex?.schemas, 'schemas/index.json', 'schemas').map((e) => e.schema_file));
for (const f of readdirSync(join(root, 'schemas'))) {
  if (f.endsWith('.json') && f !== 'index.json' && !listed.has(`schemas/${f}`)) fail('schemas/index.json', null, `schemas/${f} is not listed`);
}

const listedCampaignDirs = new Set();
for (const entry of items(campIndex?.campaigns, 'campaigns/index.json', 'campaigns')) {
  listedCampaignDirs.add(entry.id);
  const p = load(entry.pack_file);
  if (!p) continue;
  campCount++;
  if (p.id !== entry.id) fail(entry.pack_file, entry.id, `id mismatch "${p.id}"`);
  if (p.system_id !== entry.system_id) fail(entry.pack_file, entry.id, 'system_id differs from campaigns/index.json');
  if (entry.license_type && p.license !== entry.license_type) fail(entry.pack_file, entry.id, `license "${p.license}" differs from campaigns/index.json "${entry.license_type}"`);
  for (const docFile of ['LICENSE', 'ATTRIBUTION.md']) {
    try {
      const content = readFileSync(join(root, 'campaigns', entry.id, docFile), 'utf8').trim();
      if (!content) fail(`campaigns/${entry.id}/${docFile}`, entry.id, `${docFile} is empty`);
    } catch {
      fail(`campaigns/${entry.id}/${docFile}`, entry.id, `${docFile} is missing`);
    }
  }
  checkPack(p, entry.pack_file, schemaIds);
}

for (const d of readdirSync(join(root, 'campaigns'), { withFileTypes: true })) {
  if (d.isDirectory() && !listedCampaignDirs.has(d.name)) fail('campaigns/index.json', null, `campaigns/${d.name} is not listed`);
}

if (errors.length) {
  console.error(errors.map((e) => `FAIL ${e}`).join('\n'));
  process.exit(1);
}
console.log(`OK: ${schemaCount} schemas, ${campCount} campaign${campCount === 1 ? '' : 's'}`);
