// Reward drafting, shop stock and event tables: everything a room can offer
// after a battle, weighted so rare cards feel earned rather than expected.
import { DRAFTABLE_CARDS, cardById } from './card-database.js';
import { TONIC_DEFINITIONS, hasRelic, relicById, tonicById, unownedRelics } from './relic-effects.js';

const RARITY_WEIGHTS = { COMMON: 62, UNCOMMON: 28, RARE: 9, 'NAMED STAR': 1 };

export function draftCardChoices(rng, run, count = 3, eliteBonus = 0) {
  const owned = new Set(run.deck.map((entry) => entry.id));
  const choices = [];
  const guard = new Set();
  let attempts = 0;
  while (choices.length < count && attempts < 200) {
    attempts += 1;
    const rarity = rng.weightedPick(
      Object.entries(RARITY_WEIGHTS).map(([value, weight]) => ({
        value,
        weight: value === 'RARE' || value === 'NAMED STAR' ? weight + eliteBonus : weight,
      })),
    );
    const pool = DRAFTABLE_CARDS.filter((card) => card.rarity === rarity);
    if (!pool.length) continue;
    const card = rng.pick(pool);
    if (guard.has(card.id)) continue;
    // A second copy is fine, a third copy of a rare is not offered.
    if (owned.has(card.id) && (rarity === 'RARE' || rarity === 'NAMED STAR')) continue;
    guard.add(card.id);
    choices.push(card.id);
  }
  return choices;
}

export function battleGoldReward(rng, roomType, actIndex) {
  const base = roomType === 'ELITE' ? 42 : roomType === 'BOSS' ? 90 : 18;
  return base + actIndex * 8 + rng.nextInt(0, 12);
}

export function draftRelicChoice(rng, run) {
  const pool = unownedRelics(run);
  if (!pool.length) return null;
  return rng.pick(pool).id;
}

export function draftTonic(rng) {
  return rng.pick(TONIC_DEFINITIONS).id;
}

export function shopStock(rng, run) {
  const cards = draftCardChoices(rng, run, 4, 4).map((id) => ({
    kind: 'card', id, price: cardPrice(id),
  }));
  const relicId = draftRelicChoice(rng, run);
  const items = [...cards];
  if (relicId) items.push({ kind: 'relic', id: relicId, price: 150 });
  items.push({ kind: 'tonic', id: draftTonic(rng), price: 45 });
  items.push({ kind: 'remove', id: 'remove-card', price: 60 + run.removals * 20 });
  items.push({ kind: 'heal', id: 'shop-heal', price: 40 });
  return items;
}

export function cardPrice(cardId) {
  const card = cardById(cardId);
  const byRarity = { COMMON: 48, UNCOMMON: 78, RARE: 135, 'NAMED STAR': 220 };
  return byRarity[card.rarity] + card.cost * 6;
}

export const EVENT_TABLE = [
  {
    id: 'fallen-star', title: 'THE FALLEN STAR',
    body: 'A star has crashed through the chart and hums in the crater. Its light could mend you, or be bottled and sold.',
    choices: [
      { label: 'Bask in the light — heal 18 HP', effect: { heal: 18 } },
      { label: 'Bottle the light — gain 70 Gold', effect: { gold: 70 } },
      { label: 'Study the crater — gain a random card', effect: { card: true } },
    ],
  },
  {
    id: 'void-broker', title: 'THE VOID BROKER',
    body: 'A hooded figure offers power at the usual price. The price is written in red ink, in your own handwriting.',
    choices: [
      { label: 'Sign — lose 8 max HP, gain a relic', effect: { maxHp: -8, relic: true } },
      { label: 'Haggle — lose 6 HP, gain 90 Gold', effect: { hp: -6, gold: 90 } },
      { label: 'Walk away', effect: {} },
    ],
  },
  {
    id: 'beast-shrine', title: 'SHRINE OF SMALL BEASTS',
    body: 'Dozens of tiny carved beasts watch you. An offering bowl sits empty. Something here wants company.',
    choices: [
      { label: 'Offer 40 Gold — gain a Beast card', effect: { gold: -40, beastCard: true } },
      { label: 'Rest among them — heal 12 HP', effect: { heal: 12 } },
      { label: 'Take a carving — gain a Tonic', effect: { tonic: true } },
    ],
  },
  {
    id: 'broken-orrery', title: 'THE BROKEN ORRERY',
    body: 'Brass planets orbit a dead sun. One gear is missing. Your pack might hold a substitute, or a hammer.',
    choices: [
      { label: 'Repair it — gain a relic', effect: { relic: true } },
      { label: 'Strip the brass — gain 80 Gold', effect: { gold: 80 } },
      { label: 'Wind it anyway — upgrade a random card', effect: { upgrade: true } },
    ],
  },
  {
    id: 'tide-pool', title: 'THE SINGING TIDE POOL',
    body: 'The pool reflects a sky that does not exist yet. Drinking might show you the road ahead, briefly.',
    choices: [
      { label: 'Drink — gain a random card', effect: { card: true } },
      { label: 'Fill a flask — gain a Tonic', effect: { tonic: true } },
      { label: 'Listen — heal 10 HP', effect: { heal: 10 } },
    ],
  },
  {
    id: 'ashen-library', title: 'THE ASHEN LIBRARY',
    body: 'Every book is the same book, burned at a different page. One page is still legible, and it is about you.',
    choices: [
      { label: 'Read it — upgrade a random card', effect: { upgrade: true } },
      { label: 'Burn the rest — gain 60 Gold', effect: { gold: 60 } },
      { label: 'Shelve your fear — remove a random card', effect: { removeRandom: true } },
    ],
  },
];

export function draftEvent(rng) {
  return rng.pick(EVENT_TABLE);
}

// Aether Flask: entering any room grants a free Tonic while a slot is open.
export function applyAetherFlask(run) {
  if (!hasRelic(run, 'aether-flask')) return null;
  const slot = run.tonics.indexOf(null);
  if (slot < 0) return null;
  const tonic = draftTonic(run.rng);
  run.tonics[slot] = tonic;
  return tonic;
}

// One event choice, applied whole or not at all: a choice that costs Gold
// the player does not have grants nothing — no card, no relic, no heal.
export function applyEventEffect(run, effect) {
  if (effect.gold && effect.gold < 0 && run.gold < -effect.gold) {
    return 'Not enough Gold — nothing happens.';
  }
  const notes = [];
  if (effect.heal) { run.hp = Math.min(run.maxHp, run.hp + effect.heal); notes.push(`Healed ${effect.heal} HP.`); }
  if (effect.hp) { run.hp = Math.max(1, run.hp + effect.hp); notes.push(`Lost ${-effect.hp} HP.`); }
  if (effect.maxHp) { run.maxHp += effect.maxHp; run.hp = Math.min(run.hp, run.maxHp); notes.push(`Max HP ${effect.maxHp}.`); }
  if (effect.gold) {
    run.gold += effect.gold;
    notes.push(`${effect.gold > 0 ? 'Gained' : 'Paid'} ${Math.abs(effect.gold)} Gold.`);
  }
  if (effect.relic) {
    const relic = draftRelicChoice(run.rng, run);
    if (relic) { run.relics.push(relic); notes.push(`Relic gained: ${relicById(relic).name}.`); }
  }
  if (effect.tonic) {
    const tonic = draftTonic(run.rng);
    const slot = run.tonics.indexOf(null);
    if (slot >= 0) { run.tonics[slot] = tonic; notes.push(`Tonic gained: ${tonicById(tonic).name}.`); }
    else notes.push('Tonic slots full.');
  }
  if (effect.card || effect.beastCard) {
    let choices = draftCardChoices(run.rng, run, 6, 4);
    if (effect.beastCard) choices = choices.filter((id) => cardById(id).category === 'BEAST');
    const id = choices[0] || 'n01';
    run.deck.push({ uid: `card-event-${run.deck.length}-${run.rng.nextInt(0, 999999)}`, id, upgraded: false });
    notes.push(`Card added: ${cardById(id).name}.`);
  }
  if (effect.upgrade) {
    const pool = run.deck.filter((entry) => !entry.upgraded);
    if (pool.length) {
      const entry = run.rng.pick(pool);
      entry.upgraded = true;
      notes.push(`Upgraded ${cardById(entry.id).name}+.`);
    }
  }
  if (effect.removeRandom && run.deck.length > 5) {
    const index = run.rng.nextInt(0, run.deck.length - 1);
    const [gone] = run.deck.splice(index, 1);
    notes.push(`Removed ${cardById(gone.id).name} from your deck.`);
  }
  return notes.join(' ') || 'You walk on, unchanged.';
}
