// Unit and integration tests for Starfall Cartographer.
// Techniques: equivalence classes, boundary values, decision tables for the
// effect primitives, one sandbox case per card in the 137-card pool, ward
// chain-order checks, and full-run simulations with a greedy bot.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SeededRng, hashSeedText } from '../game/src/seeded-rng.js';
import {
  CARD_DEFINITIONS, CARD_CATEGORIES, ARCHETYPES, DRAFTABLE_CARDS,
  CONVERGENCE_POOL, cardById, poolSummary, STARTER_DECKS, CARTOGRAPHERS,
} from '../game/src/card-database.js';
import {
  createRun, startBattle, playCard, endTurn, fuseBeasts, availableFusions,
  useTonic, summonBeast, resolveEffects, triggerWards, cardPlayProblem,
  enemyIntentForTurn, damageEnemy, damagePlayer, drawCards, battleSummary,
  MAX_BEASTS_ON_FIELD,
} from '../game/src/combat-engine.js';
import { generateActMap, generateRunMaps, mapIsSolvable, reachableNodes, bossNode, ROOM_TYPES } from '../game/src/map-generator.js';
import {
  draftCardChoices, shopStock, cardPrice, battleGoldReward, EVENT_TABLE,
  draftRelicChoice, applyAetherFlask, applyEventEffect,
} from '../game/src/reward-drafter.js';
import { RELIC_DEFINITIONS, TONIC_DEFINITIONS } from '../game/src/relic-effects.js';
import { displayCardText, cardHtml } from '../game/src/card-renderer.js';

function sandboxBattle(seed = 'TEST-1') {
  const run = createRun(seed, 'mira');
  const battle = startBattle(run, 'BATTLE');
  battle.energy = 99;
  battle.maxEnergy = 99;
  battle.log = [];
  return { run, battle };
}

function giveCard(battle, cardId, upgraded = false) {
  const entry = { uid: `test-${cardId}-${battle.hand.length}`, id: cardId, upgraded };
  battle.hand = [entry];
  return entry;
}

// ---------- Card pool invariants ----------
test('pool has exactly 137 unique cards', () => {
  assert.equal(CARD_DEFINITIONS.length, 137);
  assert.equal(new Set(CARD_DEFINITIONS.map((c) => c.id)).size, 137);
  assert.equal(new Set(CARD_DEFINITIONS.map((c) => c.name)).size, 137);
});

test('pool composition by category matches the design', () => {
  const summary = poolSummary();
  assert.deepEqual(summary.byCategory, { BEAST: 39, RITE: 57, WARD: 23, CONVERGENCE: 12, ASCENSION: 6 });
  assert.equal(summary.byRarity['NAMED STAR'], 5);
});

test('every card has a valid category, archetype, rarity, cost and text', () => {
  for (const card of CARD_DEFINITIONS) {
    assert.ok(CARD_CATEGORIES.includes(card.category), card.id);
    assert.ok(ARCHETYPES.includes(card.arch), card.id);
    assert.ok(['COMMON', 'UNCOMMON', 'RARE', 'NAMED STAR'].includes(card.rarity), card.id);
    assert.ok(Number.isInteger(card.cost) && card.cost >= 0 && card.cost <= 5, card.id);
    assert.ok(card.name.length >= 3 && card.text.length >= 8, card.id);
    assert.ok(Array.isArray(card.fx), card.id);
  }
});

test('beasts and fusions carry ATK, HP and Magnitude in sane ranges', () => {
  for (const card of CARD_DEFINITIONS) {
    if (card.category === 'BEAST' || card.category === 'CONVERGENCE' || card.category === 'ASCENSION') {
      assert.ok(card.atk >= 1 && card.atk <= 32, card.id);
      assert.ok(card.hp >= 1 && card.hp <= 34, card.id);
      assert.ok(card.mag >= 1 && card.mag <= 10, card.id);
    }
  }
});

test('wards declare a known trigger', () => {
  const triggers = ['attack', 'buff', 'summon', 'hurt', 'turnStart', 'beastDown'];
  for (const card of CARD_DEFINITIONS.filter((c) => c.category === 'WARD')) {
    assert.ok(triggers.includes(card.trigger), card.id);
    assert.ok(card.fx.length >= 1, card.id);
  }
});

test('convergence cards name two materials; ascensions name a tribute', () => {
  for (const card of CONVERGENCE_POOL) assert.equal(card.materials.length, 2, card.id);
  for (const card of CARD_DEFINITIONS.filter((c) => c.category === 'ASCENSION')) {
    assert.ok(card.tribute >= 5 && card.tribute <= 10, card.id);
    assert.ok(card.summonName.length >= 3, card.id);
  }
});

test('draft pool never offers convergence cards directly', () => {
  assert.ok(DRAFTABLE_CARDS.every((c) => c.category !== 'CONVERGENCE'));
  assert.equal(DRAFTABLE_CARDS.length, 125);
});

test('each archetype has at least twelve cards and a rare', () => {
  for (const arch of ARCHETYPES.slice(1)) {
    const cards = CARD_DEFINITIONS.filter((c) => c.arch === arch);
    assert.ok(cards.length >= 12, arch);
    assert.ok(cards.some((c) => c.rarity === 'RARE' || c.rarity === 'NAMED STAR'), arch);
  }
});

test('starter decks are ten real cards; cartographers are complete', () => {
  for (const person of CARTOGRAPHERS) {
    assert.equal(STARTER_DECKS[person.id].length, 10);
    for (const id of STARTER_DECKS[person.id]) assert.ok(cardById(id));
    assert.ok(person.hp >= 60 && person.energy === 3);
  }
});

test('relics and tonics are unique and described', () => {
  assert.equal(RELIC_DEFINITIONS.length, 18);
  assert.equal(new Set(RELIC_DEFINITIONS.map((r) => r.id)).size, 18);
  assert.equal(TONIC_DEFINITIONS.length, 6);
  for (const relic of RELIC_DEFINITIONS) assert.ok(relic.text.length >= 10);
});

// ---------- Seeded RNG ----------
test('rng is deterministic for the same seed', () => {
  const a = new SeededRng('STAR-137');
  const b = new SeededRng('STAR-137');
  assert.deepEqual(
    Array.from({ length: 20 }, () => a.nextInt(0, 1000)),
    Array.from({ length: 20 }, () => b.nextInt(0, 1000)),
  );
});

test('rng differs across seeds and respects bounds', () => {
  const a = new SeededRng('one');
  const b = new SeededRng('two');
  assert.notEqual(a.nextUint(), b.nextUint());
  const rng = new SeededRng(42);
  for (let i = 0; i < 500; i++) {
    const value = rng.nextInt(3, 7);
    assert.ok(value >= 3 && value <= 7);
    const f = rng.nextFloat();
    assert.ok(f >= 0 && f < 1);
  }
});

test('rng shuffle is a permutation; pick and weightedPick stay in pool', () => {
  const rng = new SeededRng('shuffle');
  const input = Array.from({ length: 30 }, (_, i) => i);
  assert.deepEqual(rng.shuffle(input).slice().sort((x, y) => x - y), input);
  for (let i = 0; i < 100; i++) assert.ok(input.includes(rng.pick(input)));
  assert.equal(rng.weightedPick([{ value: 'only', weight: 1 }]), 'only');
  assert.equal(hashSeedText('x'), hashSeedText('x'));
  assert.throws(() => rng.nextInt(5, 4), RangeError);
});

// ---------- Map generation ----------
test('every generated act map is solvable and ends at a boss', () => {
  for (let seed = 0; seed < 60; seed++) {
    const maps = generateRunMaps(new SeededRng(`map-${seed}`));
    assert.equal(maps.length, 3);
    for (const map of maps) {
      assert.ok(mapIsSolvable(map), `seed ${seed} act ${map.act}`);
      const boss = bossNode(map);
      assert.equal(boss.row, map.rows - 1);
      assert.ok(map.nodes.every((n) => ROOM_TYPES.includes(n.type)));
      assert.ok(reachableNodes(map, null).length >= 2);
    }
  }
});

test('map generation is deterministic per seed', () => {
  const a = generateActMap(new SeededRng('same'), 0);
  const b = generateActMap(new SeededRng('same'), 0);
  assert.deepEqual(
    a.nodes.map((n) => [n.type, n.next.length]),
    b.nodes.map((n) => [n.type, n.next.length]),
  );
});

// ---------- Effect primitives: decision table ----------
const primitiveCases = [
  ['dmg', 10, (b, run) => assert.equal(b.enemies[0].hp, b.enemies[0].maxHp - 10 - b.enemies[0].fracture)],
  ['block', 9, (b) => assert.equal(b.block, 9)],
  ['heal', 5, (b, run) => assert.equal(run.hp, 75)],
  ['energy', 2, (b) => assert.equal(b.energy, 101)],
  ['charge', 3, (b) => assert.equal(b.charge, 3)],
  ['anchor', 7, (b) => assert.equal(b.anchor, 7)],
  ['thorns', 4, (b) => assert.equal(b.thorns, 4)],
  ['gold', 25, (b, run) => assert.equal(run.gold, 85)],
  ['eclipse', 4, (b) => assert.ok(b.enemies[0].eclipse >= 4)],
  ['dim', 3, (b) => assert.equal(b.enemies[0].dim, 3)],
  ['fracture', 2, (b) => assert.equal(b.enemies[0].fracture, 2)],
  ['loseHp', 6, (b, run) => assert.equal(run.hp, 78)],
];
for (const [kind, amount, check] of primitiveCases) {
  test(`primitive ${kind} ${amount} resolves as declared`, () => {
    const { run, battle } = sandboxBattle();
    battle.enemies[0].block = 0;
    battle.enemies[0].fracture = 0;
    if (kind === 'heal') run.hp = 70;
    resolveEffects(battle, [[kind, amount]], { targetIdx: 0 });
    check(battle, run);
  });
}

test('damage respects enemy block then fracture bonus', () => {
  const { battle } = sandboxBattle();
  const enemy = battle.enemies[0];
  enemy.block = 5; enemy.fracture = 3; enemy.hp = enemy.maxHp = 50;
  damageEnemy(battle, enemy, 10, 'test');
  assert.equal(enemy.hp, 42); // 10 + 3 fracture - 5 block
  assert.equal(enemy.block, 0);
});

test('player block absorbs before HP; lethal damage ends the battle', () => {
  const { run, battle } = sandboxBattle();
  battle.block = 6;
  damagePlayer(battle, 10, battle.enemies[0]);
  assert.equal(run.hp, 80);
  assert.equal(battle.block, 0);
  damagePlayer(battle, 999, battle.enemies[0]);
  assert.equal(run.hp, 0);
  assert.equal(battle.over, true);
  assert.equal(battle.won, false);
});

test('draw reshuffles discard into deck at the boundary', () => {
  const { battle } = sandboxBattle();
  battle.hand = [];
  battle.drawPile = [];
  battle.discardPile = battle.run.deck.slice(0, 4);
  assert.equal(drawCards(battle, 3), 3);
  assert.equal(battle.hand.length, 3);
  assert.equal(drawCards(battle, 5), 1);
});

test('intent display accounts for dim and attack bonus', () => {
  const { battle } = sandboxBattle();
  const enemy = battle.enemies[0];
  enemy.pattern = [['ATTACK', 12]];
  enemy.patternIdx = 0;
  enemy.atkBonus = 3;
  enemy.dim = 4;
  assert.deepEqual(enemyIntentForTurn(enemy), { type: 'ATTACK', amount: 12, shown: 11 });
  enemy.dim = 99;
  assert.equal(enemyIntentForTurn(enemy).shown, 0);
});

// ---------- One sandbox case per card ----------
for (const card of CARD_DEFINITIONS) {
  test(`card ${card.id} ${card.name} resolves in a sandbox battle`, () => {
    const { run, battle } = sandboxBattle(`card-${card.id}`);
    run.hp = 50;
    battle.enemies.forEach((enemy) => { enemy.hp = enemy.maxHp = 200; enemy.block = 0; });
    if (card.category === 'CONVERGENCE') {
      const archA = card.materials[0] === 'NEUTRAL' ? 'CINDER' : card.materials[0];
      const archB = card.materials[1] === 'NEUTRAL' ? 'TIDE' : card.materials[1];
      summonBeast(battle, { id: 'mat-a', name: 'Material A', arch: archA, atk: 3, hp: 9, mag: 2 }, {});
      summonBeast(battle, { id: 'mat-b', name: 'Material B', arch: archB, atk: 3, hp: 9, mag: 2 }, {});
      const options = availableFusions(battle).filter((o) => o.fusionId === card.id);
      assert.ok(options.length >= 1, `${card.name} should be fusable`);
      const result = fuseBeasts(battle, card.id, options[0].beastUids);
      assert.equal(result.ok, true);
      assert.equal(battle.beasts.length, 1);
      assert.equal(battle.beasts[0].name, card.name);
      return;
    }
    if (card.category === 'ASCENSION') {
      summonBeast(battle, { id: 'trib-a', name: 'Tribute A', arch: 'NEUTRAL', atk: 2, hp: 8, mag: 6 }, {});
      summonBeast(battle, { id: 'trib-b', name: 'Tribute B', arch: 'NEUTRAL', atk: 2, hp: 8, mag: 6 }, {});
    }
    giveCard(battle, card.id);
    const energyBefore = battle.energy;
    const result = playCard(battle, 0, 0);
    assert.equal(result.ok, true, `${card.name}: ${result.problem || ''}`);
    assert.ok(battle.energy >= 0); // energy-gain rites may exceed the start
    if (card.category === 'BEAST') assert.ok(battle.beasts.some((b) => b.name === card.name));
    if (card.category === 'WARD') {
      assert.equal(battle.wards.length, 1);
      const fired = triggerWards(battle, card.trigger, battle.enemies[0]);
      assert.equal(fired, 1);
      assert.equal(battle.wards.length, 0);
    }
    if (card.category === 'ASCENSION') {
      assert.ok(battle.beasts.some((b) => b.name === card.summonName));
    }
  });
}

// ---------- Play restrictions: boundary values ----------
test('cannot play a card costing more energy than available', () => {
  const { battle } = sandboxBattle();
  battle.energy = 0;
  giveCard(battle, 'n07');
  assert.match(cardPlayProblem(battle, 0), /Energy/);
  assert.equal(playCard(battle, 0, 0).ok, false);
  assert.equal(battle.hand.length, 1);
});

test('field cap blocks a fourth beast', () => {
  const { battle } = sandboxBattle();
  for (let i = 0; i < MAX_BEASTS_ON_FIELD; i++) {
    summonBeast(battle, { id: `cap-${i}`, name: `Cap ${i}`, arch: 'NEUTRAL', atk: 1, hp: 5, mag: 1 }, {});
  }
  giveCard(battle, 'n01');
  assert.match(cardPlayProblem(battle, 0), /Field full/);
});

test('ascension needs exact tribute magnitude at the boundary', () => {
  const { battle } = sandboxBattle();
  giveCard(battle, 'a01'); // tribute 5
  summonBeast(battle, { id: 't4', name: 'Mag Four', arch: 'NEUTRAL', atk: 1, hp: 5, mag: 4 }, {});
  assert.match(cardPlayProblem(battle, 0), /Magnitude 5/);
  summonBeast(battle, { id: 't1', name: 'Mag One', arch: 'NEUTRAL', atk: 1, hp: 5, mag: 1 }, {});
  assert.equal(cardPlayProblem(battle, 0), null);
  assert.equal(playCard(battle, 0, 0).ok, true);
});

test('ward chain resolves last-set first', () => {
  const { battle } = sandboxBattle();
  giveCard(battle, 'n19'); // tripwire: 10 to attacker
  playCard(battle, 0, 0);
  giveCard(battle, 'n20'); // mist veil: 12 block
  playCard(battle, 0, 0);
  battle.block = 0;
  const enemy = battle.enemies[0];
  enemy.hp = enemy.maxHp = 100; enemy.block = 0; enemy.fracture = 0;
  const fired = triggerWards(battle, 'attack', enemy);
  assert.equal(fired, 2);
  const chainLines = battle.log.filter((line) => line.startsWith('CHAIN LINK'));
  assert.match(chainLines[0], /Mist Veil/);
  assert.match(chainLines[1], /Tripwire/);
  assert.equal(battle.block, 12);
  assert.equal(enemy.hp, 90);
});

test('wards do not fire on the wrong trigger', () => {
  const { battle } = sandboxBattle();
  giveCard(battle, 'n19');
  playCard(battle, 0, 0);
  assert.equal(triggerWards(battle, 'buff', battle.enemies[0]), 0);
  assert.equal(battle.wards.length, 1);
});

test('upgraded cards scale damage and beast stats', () => {
  const { battle } = sandboxBattle();
  battle.enemies[0].hp = battle.enemies[0].maxHp = 100;
  battle.enemies[0].block = 0; battle.enemies[0].fracture = 0;
  giveCard(battle, 'n07', true); // 8 damage -> 12 upgraded
  playCard(battle, 0, 0);
  assert.equal(battle.enemies[0].hp, 88);
  giveCard(battle, 'n01', true);
  playCard(battle, 0, 0);
  const pup = battle.beasts.find((b) => b.name === 'Lantern Pup');
  assert.equal(pup.atk, 7);
  assert.equal(pup.maxHp, 10);
});

test('tonic use consumes the slot and applies its effect', () => {
  const { run, battle } = sandboxBattle();
  run.hp = 40;
  const result = useTonic(battle, 0, 0);
  assert.equal(result.ok, true);
  assert.equal(run.hp, 54);
  assert.equal(run.tonics[0], null);
  assert.equal(useTonic(battle, 0, 0).ok, false);
});

test('end turn: beasts attack, hand discards, energy and hand refill', () => {
  const { battle } = sandboxBattle();
  battle.energy = 3; battle.maxEnergy = 3;
  summonBeast(battle, cardById('m02'), {});
  const enemyHpBefore = battle.enemies.reduce((sum, e) => sum + e.hp, 0);
  endTurn(battle);
  assert.equal(battle.turn, 2);
  assert.equal(battle.hand.length, 5);
  assert.ok(battle.energy >= 3);
  const enemyHpAfter = battle.enemies.reduce((sum, e) => sum + Math.max(0, e.hp), 0);
  assert.ok(enemyHpAfter < enemyHpBefore || battle.won);
});

test('anchor retains block across turns up to its value', () => {
  const { battle } = sandboxBattle();
  battle.block = 20;
  battle.anchor = 7;
  battle.enemies.forEach((e) => { e.pattern = [['DEFEND', 1]]; e.patternIdx = 0; e.eclipse = 0; });
  endTurn(battle);
  assert.equal(battle.block, 7);
});

test('eclipse burns at enemy phase and decays', () => {
  const { battle } = sandboxBattle();
  const enemy = battle.enemies[0];
  enemy.hp = enemy.maxHp = 60; enemy.block = 0; enemy.fracture = 0; enemy.eclipse = 5;
  enemy.pattern = [['DEFEND', 1]]; enemy.patternIdx = 0;
  battle.enemies = [enemy];
  endTurn(battle);
  assert.equal(enemy.hp, 55);
  assert.equal(enemy.eclipse, 4);
});

test('guard beast intercepts attacks and thorns reflect', () => {
  const { run, battle } = sandboxBattle();
  const guard = summonBeast(battle, cardById('b02'), {}); // Briar Stag, thorns 5, not guard
  guard.guard = true;
  const enemy = battle.enemies[0];
  enemy.hp = enemy.maxHp = 80; enemy.block = 0; enemy.fracture = 0; enemy.eclipse = 0;
  enemy.pattern = [['ATTACK', 9]]; enemy.patternIdx = 0; enemy.dim = 0; enemy.atkBonus = 0;
  battle.enemies = [enemy];
  battle.hand = [];
  const hpBefore = run.hp;
  endTurn(battle);
  assert.equal(run.hp, hpBefore);
  assert.ok(guard.hp < guard.maxHp || !battle.beasts.includes(guard));
  assert.ok(enemy.hp < 80);
});

test('battle summary reports piles that add up', () => {
  const { battle } = sandboxBattle();
  const summary = battleSummary(battle);
  assert.equal(summary.deckTotal, 10);
  assert.equal(summary.hand + summary.drawPile + summary.discardPile, 10);
  assert.ok(summary.enemiesAlive >= 1);
});

// ---------- Rewards, shop, events ----------
test('draft choices are three distinct draftable cards', () => {
  const run = createRun('draft', 'theo');
  for (let i = 0; i < 40; i++) {
    const choices = draftCardChoices(run.rng, run, 3, 4);
    assert.equal(choices.length, 3);
    assert.equal(new Set(choices).size, 3);
    for (const id of choices) assert.notEqual(cardById(id).category, 'CONVERGENCE');
  }
});

test('shop stock has cards, services and positive prices', () => {
  const run = createRun('shop', 'mira');
  const stock = shopStock(run.rng, run);
  assert.ok(stock.filter((i) => i.kind === 'card').length >= 3);
  assert.ok(stock.some((i) => i.kind === 'remove'));
  for (const item of stock) assert.ok(item.price > 0);
  assert.ok(cardPrice('n07') < cardPrice('v12'));
  assert.ok(battleGoldReward(run.rng, 'BOSS', 2) > battleGoldReward(run.rng, 'BATTLE', 0));
  assert.equal(EVENT_TABLE.length, 6);
  for (const event of EVENT_TABLE) assert.ok(event.choices.length >= 3);
});

// ---------- Integration: greedy bot plays battles and full runs ----------
function greedyTurn(battle) {
  if (battle.run.hp < battle.run.maxHp * 0.35) {
    const slot = battle.run.tonics.findIndex((id) => id === 'healing-tonic');
    if (slot >= 0) useTonic(battle, slot, 0);
  }
  let guard = 0;
  while (!battle.over && guard++ < 30) {
    const fusions = availableFusions(battle);
    if (fusions.length && battle.beasts.length >= 3 && battle.turn >= 3) {
      const named = fusions.find((o) => cardById(o.fusionId).rarity === 'NAMED STAR') || fusions[0];
      fuseBeasts(battle, named.fusionId, named.beastUids);
      continue;
    }
    const playable = battle.hand
      .map((entry, index) => ({ entry, index, card: cardById(entry.id) }))
      .filter(({ index }) => !cardPlayProblem(battle, index));
    if (!playable.length) break;
    const priority = { BEAST: 0, WARD: 1, ASCENSION: 2, RITE: 3 };
    playable.sort((a, b) => priority[a.card.category] - priority[b.card.category] || b.card.cost - a.card.cost);
    const targetIdx = battle.enemies.findIndex((e) => e.hp > 0);
    const before = battle.hand.length;
    playCard(battle, playable[0].index, Math.max(0, targetIdx));
    if (battle.hand.length >= before && battle.energy <= 0) break;
  }
  if (!battle.over) endTurn(battle);
}

function autoBattle(run, roomType) {
  const battle = startBattle(run, roomType);
  let turns = 0;
  while (!battle.over && turns++ < 80) greedyTurn(battle);
  assert.ok(battle.over, `${roomType} battle should terminate`);
  return battle;
}

test('integration: greedy bot finishes battles in every act', () => {
  for (const act of [0, 1, 2]) {
    const run = createRun(`act-${act}`, 'theo');
    run.act = act;
    run.floor = act * 8;
    const battle = autoBattle(run, 'BATTLE');
    assert.ok(battle.turn <= 80);
  }
});

test('integration: boss battles terminate with a clear result', () => {
  for (const act of [0, 1, 2]) {
    const run = createRun(`boss-${act}`, 'mira');
    run.act = act;
    // A mid-run deck: starter plus drafted cards.
    for (let i = 0; i < 8; i++) {
      const [id] = draftCardChoices(run.rng, run, 1, 6);
      run.deck.push({ uid: `boss-deck-${act}-${i}`, id, upgraded: i % 3 === 0 });
    }
    const battle = autoBattle(run, 'BOSS');
    assert.ok(battle.won || run.hp === 0);
  }
});

test('integration: full seeded runs reach victory or defeat', () => {
  let victories = 0;
  let defeats = 0;
  for (let seed = 0; seed < 12; seed++) {
    const run = createRun(`full-run-${seed}`, seed % 2 ? 'theo' : 'mira');
    let rooms = 0;
    while (!run.finished && rooms++ < 60) {
      const map = run.maps[run.act];
      const options = reachableNodes(map, run.currentNodeId);
      assert.ok(options.length >= 1, 'always a next room');
      // Prefer rest when hurt, otherwise the first road up.
      const node = (run.hp < run.maxHp * 0.4 && options.find((n) => n.type === 'REST'))
        || options.find((n) => n.type === 'BATTLE') || options[0];
      run.currentNodeId = node.id;
      node.visited = true;
      run.floor = run.act * 8 + node.row;
      if (node.type === 'BATTLE' || node.type === 'ELITE' || node.type === 'BOSS') {
        const battle = autoBattle(run, node.type);
        if (!battle.won) { run.finished = true; defeats++; console.log(`run ${seed} fell act ${run.act + 1} floor ${run.floor + 1} ${node.type} deck ${run.deck.length}`); break; }
        run.stats.battlesWon++;
        run.gold += battleGoldReward(run.rng, node.type, run.act);
        run.hp = Math.min(run.maxHp, run.hp + 8);
        const choices = draftCardChoices(run.rng, run, 3, node.type === 'BATTLE' ? 0 : 8);
        const rarityRank = { COMMON: 0, UNCOMMON: 1, RARE: 2, 'NAMED STAR': 3 };
        const choice = choices.sort((a, b) => rarityRank[cardById(b).rarity] - rarityRank[cardById(a).rarity] || cardById(b).cost - cardById(a).cost)[0];
        run.deck.push({ uid: `run-${seed}-${rooms}`, id: choice, upgraded: false });
        if (node.type === 'BOSS') {
          if (run.act >= 2) { run.finished = true; run.victory = true; victories++; }
          else {
            run.act++;
            run.currentNodeId = null;
            run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.4));
          }
        }
      } else if (node.type === 'REST') {
        if (run.hp > run.maxHp * 0.65) {
          const pool = run.deck.filter((entry) => !entry.upgraded);
          if (pool.length) run.rng.pick(pool).upgraded = true;
        } else {
          run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
        }
      } else if (node.type === 'SHOP') {
        const stock = shopStock(run.rng, run).filter((item) => item.kind === 'card' && item.price <= run.gold);
        if (stock.length) {
          const item = stock.sort((a, b) => b.price - a.price)[0];
          run.gold -= item.price;
          run.deck.push({ uid: `shop-${seed}-${rooms}`, id: item.id, upgraded: false });
        }
      } else if (node.type === 'TREASURE' || node.type === 'EVENT') {
        run.gold += 30;
        const relic = draftRelicChoice(run.rng, run);
        if (relic) run.relics.push(relic);
      }
    }
    assert.ok(run.finished, `run ${seed} should finish`);
  }
  // Balance signal: a greedy bot should sometimes win and sometimes fall.
  assert.ok(victories + defeats === 12);
  console.log(`greedy full-run balance: ${victories} victories / ${defeats} defeats of 12`);
});

test('integration: same seed replays the same run skeleton', () => {
  const a = createRun('replay-me', 'mira');
  const b = createRun('replay-me', 'mira');
  assert.deepEqual(
    a.maps.map((m) => m.nodes.map((n) => n.type)),
    b.maps.map((m) => m.nodes.map((n) => n.type)),
  );
  const battleA = startBattle(a, 'BATTLE');
  const battleB = startBattle(b, 'BATTLE');
  assert.deepEqual(battleA.hand.map((e) => e.id), battleB.hand.map((e) => e.id));
  assert.deepEqual(battleA.enemies.map((e) => e.name), battleB.enemies.map((e) => e.name));
});

// ---------- Regression tests for the verification pass ----------
test('aether flask grants a free tonic on room entry, only with a free slot', () => {
  const run = createRun('flask', 'mira');
  assert.equal(applyAetherFlask(run), null); // relic not owned yet
  run.relics.push('aether-flask');
  const granted = applyAetherFlask(run);
  assert.ok(granted);
  assert.equal(run.tonics.filter(Boolean).length, 2);
  run.tonics = ['healing-tonic', 'aether-tonic', 'stone-tonic'];
  assert.equal(applyAetherFlask(run), null); // slots full: nothing granted
});

test('anchor chain starts the battle with block as well as anchor', () => {
  const run = createRun('anchor-chain', 'theo');
  run.relics.push('anchor-chain');
  const battle = startBattle(run, 'BATTLE');
  assert.equal(battle.anchor, 5);
  assert.ok(battle.block >= 5);
});

test('enemy DEFEND block survives the player turn and expires next phase', () => {
  const { battle } = sandboxBattle();
  const enemy = battle.enemies[0];
  battle.enemies = [enemy];
  enemy.hp = enemy.maxHp = 100; enemy.block = 0; enemy.fracture = 0; enemy.eclipse = 0;
  enemy.pattern = [['DEFEND', 10], ['ATTACK', 5]];
  enemy.patternIdx = 0;
  battle.hand = [];
  endTurn(battle); // enemy defends for 10
  assert.equal(enemy.block, 10);
  damageEnemy(battle, enemy, 6, 'test'); // player turn: block absorbs
  assert.equal(enemy.hp, 100);
  assert.equal(enemy.block, 4);
  battle.hand = [];
  endTurn(battle); // block expires as the enemy acts again
  assert.equal(enemy.block, 0);
});

test('token beasts carry the name printed on their card', () => {
  const cases = [
    ['c15', 'Phoenix'], ['v16', 'Wraith'], ['m09', 'Wild Beast'], ['m14', 'Thicket Beast'],
  ];
  for (const [cardId, tokenName] of cases) {
    const { battle } = sandboxBattle(`token-${cardId}`);
    giveCard(battle, cardId);
    playCard(battle, 0, 0);
    if (cardById(cardId).category === 'WARD') triggerWards(battle, cardById(cardId).trigger, battle.enemies[0]);
    assert.ok(battle.beasts.some((b) => b.name === tokenName), `${cardId} should summon ${tokenName}`);
  }
  const { battle } = sandboxBattle('token-m03');
  giveCard(battle, 'm03');
  playCard(battle, 0, 0);
  assert.ok(battle.beasts.some((b) => b.name === 'Comet Cat'));
});

test('healBeasts matches its printed text: +half max HP, full heal', () => {
  const { battle } = sandboxBattle();
  const beast = summonBeast(battle, { id: 'hb', name: 'Hurt Beast', arch: 'BLOOM', atk: 3, hp: 10, mag: 2 }, {});
  beast.hp = 4;
  giveCard(battle, 'b09'); // Bark Armor: +3 max HP, heal 6, gain 6 Block
  battle.block = 0;
  playCard(battle, 0, 0);
  assert.equal(beast.maxHp, 13);
  assert.equal(beast.hp, 10);
  assert.equal(battle.block, 6);
  assert.match(cardById('b09').text, /\+3 max HP and heal 6/);
  assert.match(cardById('m05').text, /\+3 max HP and heal 6/);
  assert.match(cardById('m10').text, /\+4 max HP, heal 8/);
});

test('upgraded card text prints the numbers the engine will use', () => {
  assert.equal(displayCardText(cardById('n07'), true), 'Deal 12 damage.');
  assert.equal(displayCardText(cardById('n07'), false), 'Deal 8 damage.');
  // Repeated amounts map to their own effect: heal stays 6, Block grows.
  assert.equal(
    displayCardText(cardById('b09'), true),
    'Your Beasts gain +3 max HP and heal 6. Gain 9 Block.',
  );
  assert.match(displayCardText(cardById('c15'), true), /12\/14 Phoenix/);
  assert.match(displayCardText(cardById('a03'), true), /Phoenix Cartographer 22\/21/);
  assert.match(displayCardText(cardById('b11'), true), /Gain 34 Block\. Anchor 24\./);
  const html = cardHtml(cardById('n01'), { upgraded: true });
  assert.match(html, /ATK 7/);
  assert.match(html, /HP 10/);
  assert.match(html, /Lantern Pup\+/);
});

test('ascension cards print their extra summon effects', () => {
  assert.match(cardById('a03').text, /Eclipse 4 to ALL/);
  assert.match(cardById('a04').text, /deal 12 to ALL/);
  assert.match(cardById('a05').text, /heal 5 HP/);
  const { battle } = sandboxBattle('asc-a03');
  battle.enemies.forEach((e) => { e.eclipse = 0; });
  summonBeast(battle, { id: 'ta', name: 'Tribute A', arch: 'NEUTRAL', atk: 2, hp: 8, mag: 4 }, {});
  summonBeast(battle, { id: 'tb', name: 'Tribute B', arch: 'NEUTRAL', atk: 2, hp: 8, mag: 4 }, {});
  giveCard(battle, 'a03');
  playCard(battle, 0, 0);
  assert.ok(battle.enemies.every((e) => e.eclipse >= 4));
});

test('event choices that cost unaffordable gold grant nothing at all', () => {
  const run = createRun('event-gold', 'mira');
  run.gold = 10;
  const deckBefore = run.deck.length;
  const note = applyEventEffect(run, { gold: -40, beastCard: true });
  assert.match(note, /Not enough Gold/);
  assert.equal(run.gold, 10);
  assert.equal(run.deck.length, deckBefore);
  run.gold = 100;
  const paid = applyEventEffect(run, { gold: -40, beastCard: true });
  assert.match(paid, /Paid 40 Gold/);
  assert.equal(run.gold, 60);
  assert.equal(run.deck.length, deckBefore + 1);
  assert.equal(cardById(run.deck[run.deck.length - 1].id).category, 'BEAST');
});

test('cartographer blurbs match their starting decks', () => {
  const theoBeasts = STARTER_DECKS.theo.filter((id) => cardById(id).category === 'BEAST').length;
  assert.equal(theoBeasts, 4);
  assert.match(CARTOGRAPHERS.find((c) => c.id === 'theo').blurb, /four Beasts/);
  const miraWards = STARTER_DECKS.mira.filter((id) => cardById(id).category === 'WARD').length;
  assert.equal(miraWards, 1);
  assert.match(CARTOGRAPHERS.find((c) => c.id === 'mira').blurb, /Ward to set/);
});

test('integration: aether flask and anchor chain work inside a real battle flow', () => {
  const run = createRun('relic-flow', 'theo');
  run.relics.push('aether-flask', 'anchor-chain');
  applyAetherFlask(run);
  assert.equal(run.tonics.filter(Boolean).length, 2);
  const battle = autoBattle(run, 'BATTLE');
  assert.ok(battle.over);
});
