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

const PF2E_DEGREES = ['critical_success', 'success', 'failure', 'critical_failure'];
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
  if (JSON.stringify(s.resolution?.degrees) !== JSON.stringify(PF2E_DEGREES)) fail(file, 'resolution', `degrees must be ${PF2E_DEGREES.join(', ')}`);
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
  if (entry.id === 'dungeon_world_v1') checkDungeonWorld(s, file);
  if (entry.id === 'pf2e_v1') checkPf2e(s, file);
}

// Every schema file on disk must be listed, or Pages serves it with no catalog entry.
const listed = new Set(items(schemaIndex?.schemas, 'schemas/index.json', 'schemas').map((e) => e.schema_file));
for (const f of readdirSync(join(root, 'schemas'))) {
  if (f.endsWith('.json') && f !== 'index.json' && !listed.has(`schemas/${f}`)) fail('schemas/index.json', null, `schemas/${f} is not listed`);
}

for (const entry of items(campIndex?.campaigns, 'campaigns/index.json', 'campaigns')) {
  const p = load(entry.pack_file);
  if (!p) continue;
  campCount++;
  if (p.id !== entry.id) fail(entry.pack_file, entry.id, `id mismatch "${p.id}"`);
  if (p.system_id !== entry.system_id) fail(entry.pack_file, entry.id, 'system_id differs from campaigns/index.json');
  checkPack(p, entry.pack_file, schemaIds);
}

if (errors.length) {
  console.error(errors.map((e) => `FAIL ${e}`).join('\n'));
  process.exit(1);
}
console.log(`OK: ${schemaCount} schemas, ${campCount} campaign${campCount === 1 ? '' : 's'}`);
