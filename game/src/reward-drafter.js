// Reward drafting, shop stock and event tables: everything a room can offer
// after a battle, weighted so rare cards feel earned rather than expected.
import { DRAFTABLE_CARDS, cardById } from './card-database.js';
import { TONIC_DEFINITIONS, unownedRelics } from './relic-effects.js';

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
