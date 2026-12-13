// Combat engine: turns, energy, enemy intents, set Wards with chain
// resolution, Beast allies, Convergence fusion and Ascension tribute.
// Pure logic with no DOM access, so Node tests drive the exact same code.
import { SeededRng } from './seeded-rng.js';
import { cardById, CARTOGRAPHERS, CONVERGENCE_POOL, STARTER_DECKS } from './card-database.js';
import { generateRunMaps } from './map-generator.js';
import { hasRelic, tonicById } from './relic-effects.js';

export const MAX_BEASTS_ON_FIELD = 3;
export const HAND_DRAW_PER_TURN = 5;
export const INTENT_TYPES = ['ATTACK', 'DEFEND', 'BUFF', 'DEBUFF', 'SUMMON'];

let uidSerial = 1;
function nextUid(prefix) {
  uidSerial += 1;
  return `${prefix}-${uidSerial}`;
}

export function createRun(seedText, characterId) {
  const character = CARTOGRAPHERS.find((c) => c.id === characterId) || CARTOGRAPHERS[0];
  const rng = new SeededRng(seedText);
  return {
    seedText: String(seedText),
    rng,
    characterId: character.id,
    characterName: character.name,
    hp: character.hp,
    maxHp: character.hp,
    baseEnergy: character.energy,
    gold: 60,
    deck: STARTER_DECKS[character.id].map((id) => ({ uid: nextUid('card'), id, upgraded: false })),
    relics: [character.relic],
    tonics: ['healing-tonic', null, null],
    maps: generateRunMaps(rng.fork('maps')),
    act: 0,
    currentNodeId: null,
    floor: 0,
    removals: 0,
    stats: { cardsPlayed: 0, damageDealt: 0, battlesWon: 0, elitesSlain: 0, beastsSummoned: 0, wardsTriggered: 0, fusions: 0, ascensions: 0, turnsTaken: 0 },
    finished: false,
    victory: false,
  };
}

export function maxEnergyFor(run) {
  return run.baseEnergy + run.act + (hasRelic(run, 'final-chart') ? 1 : 0); // each act attunes +1 Energy
}

const ENEMY_POOLS = [
  [
    { name: 'Void Mite', kind: 'mite', hp: 26, pattern: [['ATTACK', 7], ['ATTACK', 9], ['DEFEND', 8]] },
    { name: 'Chart Gnawer', kind: 'gnawer', hp: 34, pattern: [['ATTACK', 9], ['BUFF', 2], ['ATTACK', 11]] },
    { name: 'Pale Lantern', kind: 'lantern', hp: 24, pattern: [['DEBUFF', 2], ['ATTACK', 8], ['SUMMON', 1]] },
    { name: 'Rust Sentinel', kind: 'sentinel', hp: 42, pattern: [['DEFEND', 10], ['ATTACK', 12], ['ATTACK', 10]] },
  ],
  [
    { name: 'Drowned Scribe', kind: 'scribe', hp: 48, pattern: [['ATTACK', 12], ['DEBUFF', 2], ['ATTACK', 14]] },
    { name: 'Meridian Wraith', kind: 'wraith', hp: 44, pattern: [['BUFF', 3], ['ATTACK', 15], ['ATTACK', 12]] },
    { name: 'Tide Revenant', kind: 'revenant', hp: 58, pattern: [['ATTACK', 13], ['SUMMON', 1], ['ATTACK', 16]] },
    { name: 'Brass Inquisitor', kind: 'inquisitor', hp: 64, pattern: [['DEFEND', 14], ['ATTACK', 16], ['BUFF', 2]] },
  ],
  [
    { name: 'Star-Eater Spawn', kind: 'spawn', hp: 72, pattern: [['ATTACK', 16], ['ATTACK', 18], ['DEBUFF', 3]] },
    { name: 'Hollow Cartographer', kind: 'hollow', hp: 68, pattern: [['SUMMON', 1], ['ATTACK', 18], ['BUFF', 3]] },
    { name: 'Eclipse Hound', kind: 'hound', hp: 62, pattern: [['ATTACK', 15], ['ATTACK', 15], ['ATTACK', 20]] },
    { name: 'The Unwritten', kind: 'unwritten', hp: 84, pattern: [['DEBUFF', 3], ['ATTACK', 20], ['DEFEND', 16]] },
  ],
];

const ELITE_POOLS = [
  { name: 'ELITE: Gilded Maw', kind: 'maw', hp: 78, pattern: [['ATTACK', 14], ['BUFF', 3], ['ATTACK', 18], ['DEFEND', 12]] },
  { name: 'ELITE: Sunken Admiral', kind: 'admiral', hp: 118, pattern: [['SUMMON', 1], ['ATTACK', 18], ['ATTACK', 20], ['BUFF', 3]] },
  { name: 'ELITE: Keeper of Ashes', kind: 'keeper', hp: 158, pattern: [['ATTACK', 20], ['DEBUFF', 3], ['ATTACK', 24], ['SUMMON', 1]] },
];

const BOSS_POOL = [
  { name: 'BOSS: THE FALLING CHART', kind: 'boss-chart', hp: 128, pattern: [['ATTACK', 15], ['SUMMON', 1], ['BUFF', 3], ['ATTACK', 19]] },
  { name: 'BOSS: THE DROWNED MERIDIAN', kind: 'boss-meridian', hp: 188, pattern: [['DEBUFF', 3], ['ATTACK', 20], ['SUMMON', 1], ['ATTACK', 24]] },
  { name: 'BOSS: THE LAST CONSTELLATION', kind: 'boss-constellation', hp: 258, pattern: [['ATTACK', 22], ['BUFF', 4], ['SUMMON', 1], ['ATTACK', 27], ['DEBUFF', 3]] },
];

export function enemyIntentForTurn(enemy) {
  const [type, amount] = enemy.pattern[enemy.patternIdx % enemy.pattern.length];
  let shown = amount;
  if (type === 'ATTACK') shown = Math.max(0, amount + enemy.atkBonus - enemy.dim);
  return { type, amount, shown };
}

function makeEnemy(definition, rng, hpScale = 1) {
  const hp = Math.round(definition.hp * hpScale * 0.78) + rng.nextInt(0, 6);
  return {
    uid: nextUid('enemy'), name: definition.name, kind: definition.kind,
    hp, maxHp: hp, block: 0, atkBonus: 0, eclipse: 0, dim: 0, fracture: 0,
    pattern: definition.pattern.map(([type, amount]) => [type, type === 'ATTACK' ? Math.max(3, Math.round(amount * 0.68)) : amount]), patternIdx: rng.nextInt(0, definition.pattern.length - 1),
    boss: definition.name.startsWith('BOSS'), elite: definition.name.startsWith('ELITE'),
    phase: 1,
  };
}

export function summonBeast(battle, card, options = {}) {
  if (battle.beasts.length >= MAX_BEASTS_ON_FIELD) {
    battle.log.push('The field is full — no room for another Beast.');
    return null;
  }
  const upgraded = Boolean(options.upgraded);
  const beast = {
    uid: nextUid('beast'),
    cardId: card.id || 'token',
    name: options.name || card.name,
    arch: card.arch || 'NEUTRAL',
    atk: (options.atk ?? card.atk ?? 1) + (upgraded ? 2 : 0) + (hasRelic(battle.run, 'shepherd-whistle') ? 1 : 0),
    hp: (options.hp ?? card.hp ?? 1) + (upgraded ? 3 : 0),
    mag: card.mag || 1,
    guard: Boolean(card.guard),
    thornsAura: card.thornsAura || 0,
    eclipseHit: card.eclipseHit || 0,
    doubleHit: Boolean(card.doubleHit),
    huntsWeak: Boolean(card.huntsWeak),
    turnBlock: card.turnBlock || 0,
    turnDraw: card.turnDraw || 0,
    turnEnergy: card.turnEnergy || 0,
    turnEclipseAll: card.turnEclipseAll || 0,
    healTurn: card.healTurn || 0,
    atkPerBeast: card.atkPerBeast || 0,
    onDestroy: card.onDestroy || [],
  };
  beast.maxHp = beast.hp;
  battle.beasts.push(beast);
  battle.run.stats.beastsSummoned += 1;
  battle.log.push(`${beast.name} joins the field (${beast.atk} ATK / ${beast.hp} HP / Magnitude ${beast.mag}).`);
  if (card.onSummon && !options.skipOnSummon) {
    resolveEffects(battle, card.onSummon, { targetIdx: options.targetIdx });
  }
  return beast;
}

export function startBattle(run, roomType) {
  const rng = run.rng;
  let enemies;
  if (roomType === 'BOSS') {
    enemies = [makeEnemy(BOSS_POOL[run.act], rng)];
  } else if (roomType === 'ELITE') {
    enemies = [makeEnemy(ELITE_POOLS[run.act], rng)];
    if (run.act > 0) enemies.push(makeEnemy(rng.pick(ENEMY_POOLS[run.act]), rng, 0.8));
  } else {
    const count = run.floor < 2 ? rng.nextInt(1, 2) : rng.nextInt(2, 3);
    enemies = Array.from({ length: count }, () => makeEnemy(rng.pick(ENEMY_POOLS[run.act]), rng));
  }
  const battle = {
    run, roomType, enemies, beasts: [], wards: [],
    hand: [], drawPile: rng.shuffle(run.deck.slice()), discardPile: [], exhaustPile: [],
    energy: maxEnergyFor(run), maxEnergy: maxEnergyFor(run),
    block: 0, anchor: 0, thorns: 0, charge: 0, playerWeak: 0,
    turn: 1, over: false, won: false, log: [], events: [],
    wardSetCount: 0, goldEarned: 0,
  };
  if (hasRelic(run, 'ember-compass')) for (const e of enemies) e.eclipse += 2;
  if (hasRelic(run, 'iron-astrolabe')) battle.block += 8;
  if (hasRelic(run, 'thorn-brooch')) battle.thorns += 3;
  if (hasRelic(run, 'anchor-chain')) { battle.anchor += 5; battle.block += 5; }
  if (hasRelic(run, 'orrery-heart')) battle.charge += 1;
  if (hasRelic(run, 'aether-coil')) battle.energy += 1;
  if (hasRelic(run, 'beast-bell')) {
    summonBeast(battle, { id: 'bell-cub', name: 'Bell Cub', arch: 'MENAGERIE', atk: 4, hp: 6, mag: 1 }, {});
  }
  drawCards(battle, HAND_DRAW_PER_TURN + (hasRelic(run, 'tide-lantern') ? 1 : 0));
  battle.log.push(`${roomType} — ${enemies.map((e) => e.name).join(', ')} blocks the road.`);
  return battle;
}

export function drawCards(battle, count) {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (battle.drawPile.length === 0) {
      if (battle.discardPile.length === 0) break;
      battle.drawPile = battle.run.rng.shuffle(battle.discardPile);
      battle.discardPile = [];
      battle.log.push('Discard pile shuffled into the deck.');
    }
    if (battle.hand.length >= 10) break;
    battle.hand.push(battle.drawPile.pop());
    drawn += 1;
  }
  return drawn;
}

function livingEnemies(battle) {
  return battle.enemies.filter((e) => e.hp > 0);
}

export function damageEnemy(battle, enemy, rawAmount, sourceLabel) {
  if (!enemy || enemy.hp <= 0 || rawAmount <= 0) return 0;
  const amount = rawAmount + enemy.fracture;
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp -= dealt;
  battle.run.stats.damageDealt += dealt;
  battle.events.push({ kind: 'damage', targetUid: enemy.uid, amount: dealt, label: sourceLabel || '' });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    battle.log.push(`${enemy.name} is uncharted — destroyed.`);
    battle.events.push({ kind: 'enemyDown', targetUid: enemy.uid });
  }
  return dealt;
}

export function damagePlayer(battle, rawAmount, attacker) {
  if (rawAmount <= 0 || battle.over) return 0;
  const blocked = Math.min(battle.block, rawAmount);
  battle.block -= blocked;
  const dealt = rawAmount - blocked;
  if (dealt > 0) {
    battle.run.hp -= dealt;
    battle.events.push({ kind: 'playerDamage', amount: dealt });
    battle.log.push(`You take ${dealt} damage (${Math.max(0, battle.run.hp)} HP left).`);
    triggerWards(battle, 'hurt', attacker);
  } else {
    battle.log.push(`Block absorbs the hit (${battle.block} Block left).`);
  }
  if (battle.run.hp <= 0) {
    battle.run.hp = 0;
    battle.over = true;
    battle.won = false;
  }
  return dealt;
}

function destroyBeast(battle, beast, reason) {
  const index = battle.beasts.indexOf(beast);
  if (index < 0) return;
  battle.beasts.splice(index, 1);
  battle.log.push(`${beast.name} falls${reason ? ` (${reason})` : ''}.`);
  battle.events.push({ kind: 'beastDown', targetUid: beast.uid });
  if (beast.onDestroy.length) resolveEffects(battle, beast.onDestroy, {});
  if (hasRelic(battle.run, 'void-locket')) battle.energy += 1;
  if (hasRelic(battle.run, 'grave-compass')) drawCards(battle, 1);
  triggerWards(battle, 'beastDown', null);
}

const SCALABLE = new Set(['dmg', 'dmgAll', 'block', 'heal', 'eclipse', 'eclipseAll', 'gold', 'token']);

export function scaledAmount(kind, amount, upgraded) {
  if (!upgraded || amount <= 0 || !SCALABLE.has(kind)) return amount;
  return Math.ceil(amount * 1.4);
}

export function resolveEffects(battle, fxList, ctx = {}) {
  const run = battle.run;
  const target = () => {
    const living = livingEnemies(battle);
    if (!living.length) return null;
    const chosen = battle.enemies[ctx.targetIdx];
    return chosen && chosen.hp > 0 ? chosen : living[0];
  };
  for (const fx of fxList || []) {
    const [kind, rawAmount, fxName] = fx;
    const amount = scaledAmount(kind, rawAmount, ctx.upgraded);
    switch (kind) {
      case 'dmg': {
        const bonus = (ctx.fromRite && hasRelic(run, 'meridian-shard') ? 2 : 0) - battle.playerWeak;
        damageEnemy(battle, target(), Math.max(0, amount + bonus), ctx.label);
        break;
      }
      case 'dmgAll':
        for (const enemy of livingEnemies(battle)) damageEnemy(battle, enemy, amount, ctx.label);
        break;
      case 'dmgAttacker':
        if (ctx.attacker) damageEnemy(battle, ctx.attacker, amount, ctx.label);
        break;
      case 'dmgPerEclipse': {
        const enemy = target();
        if (enemy) damageEnemy(battle, enemy, amount * enemy.eclipse, ctx.label);
        break;
      }
      case 'block': battle.block += amount; break;
      case 'anchor': battle.anchor += amount; battle.block = Math.max(battle.block, 0); break;
      case 'thorns': battle.thorns += amount; break;
      case 'heal': run.hp = Math.min(run.maxHp, run.hp + amount); break;
      case 'loseHp':
        run.hp -= amount;
        battle.log.push(`You pay ${amount} HP.`);
        if (run.hp <= 0) { run.hp = 0; battle.over = true; battle.won = false; }
        break;
      case 'draw': drawCards(battle, amount); break;
      case 'discard': {
        for (let i = 0; i < amount && battle.hand.length; i++) {
          const idx = run.rng.nextInt(0, battle.hand.length - 1);
          const [gone] = battle.hand.splice(idx, 1);
          if (!gone.temp) battle.discardPile.push(gone);
          battle.log.push(`Discarded ${cardById(gone.id).name}.`);
        }
        break;
      }
      case 'exhaustHand': {
        const others = battle.hand.filter((entry) => entry !== ctx.selfEntry);
        if (others.length) {
          const gone = run.rng.pick(others);
          battle.hand.splice(battle.hand.indexOf(gone), 1);
          if (!gone.temp) battle.exhaustPile.push(gone);
          battle.log.push(`Exhausted ${cardById(gone.id).name}.`);
        }
        break;
      }
      case 'energy': battle.energy += amount; break;
      case 'charge': battle.charge += amount; break;
      case 'gold': run.gold += amount; battle.goldEarned += amount; break;
      case 'eclipse': { const e = target(); if (e) e.eclipse += amount; break; }
      case 'eclipseAll': for (const e of livingEnemies(battle)) e.eclipse += amount; break;
      case 'eclipseAttacker': if (ctx.attacker) ctx.attacker.eclipse += amount; break;
      case 'eclipseRandom': { const e = run.rng.pick(livingEnemies(battle)); if (e) e.eclipse += amount; break; }
      case 'dim': { const e = target(); if (e) e.dim += amount; break; }
      case 'dimAll': for (const e of livingEnemies(battle)) e.dim += amount; break;
      case 'dimAttacker': if (ctx.attacker) ctx.attacker.dim += amount; break;
      case 'fracture': { const e = target(); if (e) e.fracture += amount; break; }
      case 'fractureAll': for (const e of livingEnemies(battle)) e.fracture += amount; break;
      case 'fractureAttacker': if (ctx.attacker) ctx.attacker.fracture += amount; break;
      case 'fractureWeak': {
        const weak = livingEnemies(battle).sort((a, b) => a.hp - b.hp)[0];
        if (weak) weak.fracture += amount;
        break;
      }
      case 'buffAtk': for (const beast of battle.beasts) beast.atk += amount; break;
      case 'healBeasts':
        for (const beast of battle.beasts) {
          beast.maxHp += Math.floor(amount / 2);
          beast.hp = Math.min(beast.maxHp, beast.hp + amount);
        }
        break;
      case 'token':
        summonBeast(battle, { id: 'token', name: fxName || 'Star Token', arch: 'NEUTRAL', atk: amount, hp: amount + 2, mag: 2 }, {});
        break;
      case 'returnDiscard': {
        for (let i = 0; i < amount && battle.discardPile.length && battle.hand.length < 10; i++) {
          battle.hand.push(battle.discardPile.pop());
        }
        break;
      }
      case 'searchBeast': case 'searchAny': {
        const pool = battle.drawPile.filter((entry) => {
          const card = cardById(entry.id);
          return kind === 'searchAny' || card.category === 'BEAST';
        });
        if (pool.length && battle.hand.length < 10) {
          const best = pool.sort((a, b) => cardById(b.id).cost - cardById(a.id).cost)[0];
          battle.drawPile.splice(battle.drawPile.indexOf(best), 1);
          battle.hand.push(best);
          battle.log.push(`Searched out ${cardById(best.id).name}.`);
        } else battle.log.push('The search finds nothing.');
        break;
      }
      case 'copyHand': {
        const others = battle.hand.filter((entry) => entry !== ctx.selfEntry);
        if (others.length && battle.hand.length < 10) {
          const source = run.rng.pick(others);
          battle.hand.push({ uid: nextUid('copy'), id: source.id, upgraded: source.upgraded, temp: true });
          battle.log.push(`Copied ${cardById(source.id).name}.`);
        }
        break;
      }
      case 'sacrificeBlast': case 'sacrificeDraw': case 'sacrificeToken': {
        const victim = battle.beasts.slice().sort((a, b) => a.hp - b.hp)[0];
        if (!victim) { battle.log.push('No Beast to sacrifice — the rite fizzles.'); break; }
        destroyBeast(battle, victim, 'sacrificed');
        if (kind === 'sacrificeBlast') for (const e of livingEnemies(battle)) damageEnemy(battle, e, amount, ctx.label);
        if (kind === 'sacrificeDraw') drawCards(battle, amount);
        if (kind === 'sacrificeToken') {
          summonBeast(battle, { id: 'token', name: 'Evolved Star Beast', arch: 'MENAGERIE', atk: amount, hp: amount + 2, mag: 5 }, {});
        }
        break;
      }
      default:
        battle.log.push(`Unknown effect ${kind} ignored.`);
    }
    checkBattleWon(battle);
    if (battle.over) return;
  }
}

export function checkBattleWon(battle) {
  if (!battle.over && livingEnemies(battle).length === 0) {
    battle.over = true;
    battle.won = true;
  }
  return battle.won;
}

export function triggerWards(battle, trigger, attacker) {
  const matching = battle.wards.filter((ward) => ward.card.trigger === trigger);
  if (!matching.length) return 0;
  // Chain resolution: the last Ward set resolves first, link by link.
  const chain = matching.slice().reverse();
  chain.forEach((ward, index) => {
    battle.wards.splice(battle.wards.indexOf(ward), 1);
    battle.run.stats.wardsTriggered += 1;
    battle.log.push(`CHAIN LINK ${index + 1}: ${ward.card.name} triggers!`);
    battle.events.push({ kind: 'ward', label: ward.card.name });
    resolveEffects(battle, ward.card.fx, { attacker, upgraded: ward.entry.upgraded, label: ward.card.name });
  });
  return chain.length;
}

export function cardPlayProblem(battle, handIndex) {
  if (battle.over) return 'The battle is over.';
  const entry = battle.hand[handIndex];
  if (!entry) return 'No such card in hand.';
  const card = cardById(entry.id);
  let cost = card.cost;
  if (card.category === 'WARD' && battle.wardSetCount === 0 && hasRelic(battle.run, 'star-inkwell')) cost = 0;
  if (cost > battle.energy) return `Needs ${cost} Energy, you have ${battle.energy}.`;
  if (card.category === 'BEAST' && battle.beasts.length >= MAX_BEASTS_ON_FIELD) return 'Field full: 3 Beasts maximum.';
  if (card.category === 'WARD' && battle.wards.length >= 3) return 'Three Wards already set.';
  if (card.category === 'ASCENSION') {
    const totalMag = battle.beasts.reduce((sum, beast) => sum + beast.mag, 0);
    if (totalMag < card.tribute) return `Needs tribute Magnitude ${card.tribute}+, field has ${totalMag}.`;
  }
  return null;
}

export function playCard(battle, handIndex, targetIdx = 0) {
  const problem = cardPlayProblem(battle, handIndex);
  if (problem) return { ok: false, problem };
  const [entry] = battle.hand.splice(handIndex, 1);
  const card = cardById(entry.id);
  let cost = card.cost;
  if (card.category === 'WARD' && battle.wardSetCount === 0 && hasRelic(battle.run, 'star-inkwell')) cost = 0;
  battle.energy -= cost;
  battle.run.stats.cardsPlayed += 1;
  battle.events.push({ kind: 'play', label: card.name });
  if (card.category === 'BEAST') {
    summonBeast(battle, card, { upgraded: entry.upgraded, targetIdx });
  } else if (card.category === 'WARD') {
    battle.wards.push({ card, entry });
    battle.wardSetCount += 1;
    battle.log.push(`WARD SET face-down: ${card.name} waits for its trigger.`);
    return { ok: true, card };
  } else if (card.category === 'ASCENSION') {
    let gathered = 0;
    const tribute = battle.beasts.slice().sort((a, b) => a.mag - b.mag);
    for (const beast of tribute) {
      if (gathered >= card.tribute) break;
      gathered += beast.mag;
      battle.beasts.splice(battle.beasts.indexOf(beast), 1);
      battle.log.push(`${beast.name} is offered as tribute (Magnitude ${beast.mag}).`);
    }
    battle.run.stats.ascensions += 1;
    summonBeast(battle, card, { name: card.summonName, upgraded: entry.upgraded, targetIdx });
  } else {
    battle.log.push(`Played ${card.name}.`);
    resolveEffects(battle, card.fx, { targetIdx, upgraded: entry.upgraded, fromRite: true, selfEntry: entry, label: card.name });
  }
  if (!entry.temp) {
    if (card.exhaust) battle.exhaustPile.push(entry);
    else battle.discardPile.push(entry);
  }
  checkBattleWon(battle);
  return { ok: true, card };
}

export function availableFusions(battle) {
  const options = [];
  if (battle.beasts.length < 2 || battle.over) return options;
  for (let i = 0; i < battle.beasts.length; i++) {
    for (let j = i + 1; j < battle.beasts.length; j++) {
      const a = battle.beasts[i];
      const b = battle.beasts[j];
      for (const fusionCard of CONVERGENCE_POOL) {
        const [needA, needB] = fusionCard.materials;
        const anyAny = needA === 'NEUTRAL' && needB === 'NEUTRAL';
        const matches = anyAny
          || (a.arch === needA && b.arch === needB)
          || (a.arch === needB && b.arch === needA);
        if (matches) options.push({ fusionId: fusionCard.id, beastUids: [a.uid, b.uid] });
      }
    }
  }
  return options;
}

export function fuseBeasts(battle, fusionId, beastUids) {
  const fusionCard = cardById(fusionId);
  const materials = beastUids.map((uid) => battle.beasts.find((beast) => beast.uid === uid)).filter(Boolean);
  if (materials.length !== 2) return { ok: false, problem: 'Pick two Beasts on the field.' };
  for (const beast of materials) battle.beasts.splice(battle.beasts.indexOf(beast), 1);
  battle.run.stats.fusions += 1;
  battle.log.push(`CONVERGENCE: ${materials[0].name} + ${materials[1].name} fuse into ${fusionCard.name}!`);
  summonBeast(battle, fusionCard, {});
  checkBattleWon(battle);
  return { ok: true, card: fusionCard };
}

export function useTonic(battle, slotIndex, targetIdx = 0) {
  const tonicId = battle.run.tonics[slotIndex];
  if (!tonicId || battle.over) return { ok: false, problem: 'No tonic in that slot.' };
  battle.run.tonics[slotIndex] = null;
  const tonic = tonicById(tonicId);
  battle.log.push(`Drank ${tonic.name}.`);
  resolveEffects(battle, tonic.fx, { targetIdx, label: tonic.name });
  checkBattleWon(battle);
  return { ok: true, tonic };
}

function beastAttackPhase(battle) {
  for (const beast of battle.beasts.slice()) {
    const living = livingEnemies(battle);
    if (!living.length) break;
    const others = battle.beasts.length - 1;
    const atk = beast.atk + beast.atkPerBeast * others;
    const hits = beast.doubleHit ? 2 : 1;
    for (let hit = 0; hit < hits; hit++) {
      const targets = livingEnemies(battle);
      if (!targets.length) break;
      const target = beast.huntsWeak
        ? targets.slice().sort((a, b) => a.hp - b.hp)[0]
        : battle.run.rng.pick(targets);
      battle.log.push(`${beast.name} strikes ${target.name} for ${atk}.`);
      damageEnemy(battle, target, atk, beast.name);
      if (beast.eclipseHit && target.hp > 0) target.eclipse += beast.eclipseHit;
    }
  }
  checkBattleWon(battle);
}

function enemyPhase(battle) {
  for (const enemy of battle.enemies) {
    if (enemy.hp <= 0) continue;
    // Block from an earlier DEFEND protected this enemy through the
    // player's turn; it expires as the enemy's own turn begins.
    enemy.block = 0;
    if (enemy.eclipse > 0) {
      battle.log.push(`Eclipse burns ${enemy.name} for ${enemy.eclipse}.`);
      damageEnemy(battle, enemy, enemy.eclipse, 'Eclipse');
      enemy.eclipse = Math.max(0, enemy.eclipse - 1);
      if (enemy.hp <= 0) continue;
    }
    if (enemy.boss && enemy.phase === 1 && enemy.hp <= enemy.maxHp / 2) {
      enemy.phase = 2;
      enemy.atkBonus += 3;
      battle.log.push(`${enemy.name} enters PHASE 2 — its intent darkens (+3 ATK).`);
    }
    const intent = enemyIntentForTurn(enemy);
    enemy.patternIdx += 1;
    if (intent.type === 'ATTACK') {
      triggerWards(battle, 'attack', enemy);
      if (enemy.hp <= 0 || battle.over) continue;
      const amount = Math.max(0, intent.amount + enemy.atkBonus - enemy.dim);
      const guard = battle.beasts.find((beast) => beast.guard);
      battle.log.push(`${enemy.name} attacks for ${amount}${guard ? ` — ${guard.name} guards!` : ''}.`);
      if (guard) {
        guard.hp -= amount;
        battle.events.push({ kind: 'damage', targetUid: guard.uid, amount });
        if (guard.thornsAura) damageEnemy(battle, enemy, guard.thornsAura, 'Thorns');
        if (guard.hp <= 0) destroyBeast(battle, guard, 'guarding');
      } else {
        damagePlayer(battle, amount, enemy);
        if (battle.thorns && enemy.hp > 0) damageEnemy(battle, enemy, battle.thorns, 'Thorns');
      }
    } else if (intent.type === 'DEFEND') {
      enemy.block += intent.amount;
      battle.log.push(`${enemy.name} defends (+${intent.amount} Block).`);
    } else if (intent.type === 'BUFF') {
      enemy.atkBonus += intent.amount;
      battle.log.push(`${enemy.name} buffs itself (+${intent.amount} ATK).`);
      triggerWards(battle, 'buff', enemy);
    } else if (intent.type === 'DEBUFF') {
      battle.playerWeak += intent.amount;
      battle.log.push(`${enemy.name} dims your sigils (your Rites deal -${intent.amount} next turn).`);
    } else if (intent.type === 'SUMMON') {
      const minion = makeEnemy({ name: 'Void Mite', kind: 'mite', hp: 18 + battle.run.act * 8, pattern: [['ATTACK', 6 + battle.run.act * 3], ['ATTACK', 8 + battle.run.act * 3]] }, battle.run.rng);
      battle.enemies.push(minion);
      battle.log.push(`${enemy.name} summons a ${minion.name}!`);
      triggerWards(battle, 'summon', enemy);
    }
    if (battle.over) return;
  }
  for (const enemy of battle.enemies) {
    enemy.dim = Math.max(0, enemy.dim - 1);
    enemy.fracture = Math.max(0, enemy.fracture - 1);
    // Enemy Block deliberately survives into the player's turn, so a
    // DEFEND intent actually absorbs the next round of attacks.
  }
  checkBattleWon(battle);
}

export function endTurn(battle) {
  if (battle.over) return battle;
  battle.run.stats.turnsTaken += 1;
  beastAttackPhase(battle);
  // Hand is discarded at end of turn; set Wards and Beasts stay.
  for (const entry of battle.hand) if (!entry.temp) battle.discardPile.push(entry);
  battle.hand = [];
  if (!battle.over) enemyPhase(battle);
  if (battle.over) return battle;
  battle.turn += 1;
  battle.block = Math.min(battle.block, battle.anchor);
  battle.energy = battle.maxEnergy + battle.charge;
  battle.charge = 0;
  if (hasRelic(battle.run, 'dawn-prism')) battle.run.hp = Math.min(battle.run.maxHp, battle.run.hp + 2);
  for (const beast of battle.beasts) {
    if (beast.turnBlock) battle.block += beast.turnBlock;
    if (beast.turnEnergy) battle.energy += beast.turnEnergy;
    if (beast.healTurn) battle.run.hp = Math.min(battle.run.maxHp, battle.run.hp + beast.healTurn);
    if (beast.turnEclipseAll) for (const e of livingEnemies(battle)) e.eclipse += beast.turnEclipseAll;
    if (beast.turnDraw) drawCards(battle, beast.turnDraw);
  }
  drawCards(battle, HAND_DRAW_PER_TURN);
  battle.playerWeak = Math.max(0, battle.playerWeak - 2);
  triggerWards(battle, 'turnStart', null);
  battle.log.push(`— Turn ${battle.turn}: ENERGY ${battle.energy}/${battle.maxEnergy}, hand of ${battle.hand.length}. —`);
  return battle;
}

export function battleSummary(battle) {
  return {
    turn: battle.turn,
    energy: battle.energy,
    maxEnergy: battle.maxEnergy,
    hand: battle.hand.length,
    drawPile: battle.drawPile.length,
    discardPile: battle.discardPile.length,
    deckTotal: battle.run.deck.length,
    enemiesAlive: livingEnemies(battle).length,
    beasts: battle.beasts.length,
    wardsSet: battle.wards.length,
    over: battle.over,
    won: battle.won,
  };
}
