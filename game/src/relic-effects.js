// Relics: passive charting instruments. Each one hooks a named moment in the
// combat engine, so its effect is visible in the battle log when it fires.
export const RELIC_DEFINITIONS = [
  { id: 'ember-compass', name: 'Ember Compass', icon: '✦', text: 'Enemies start each battle with Eclipse 2.' },
  { id: 'shepherd-whistle', name: 'Shepherd Whistle', icon: '♪', text: 'Your Beasts gain +1 ATK.' },
  { id: 'iron-astrolabe', name: 'Iron Astrolabe', icon: '◎', text: 'Start each battle with 8 Block.' },
  { id: 'tide-lantern', name: 'Tide Lantern', icon: '☾', text: 'Draw 1 extra card on turn one.' },
  { id: 'aether-coil', name: 'Aether Coil', icon: '⚡', text: 'Gain 1 Energy on turn one.' },
  { id: 'gilded-sextant', name: 'Gilded Sextant', icon: '✧', text: 'Gain 25% more Gold from battles.' },
  { id: 'moss-amulet', name: 'Moss Amulet', icon: '❀', text: 'Heal 4 HP after each battle.' },
  { id: 'thorn-brooch', name: 'Thorn Brooch', icon: '♆', text: 'Thorns 3 in every battle.' },
  { id: 'anchor-chain', name: 'Anchor Chain', icon: '⚓', text: 'Start each battle with 5 Block and Anchor 5.' },
  { id: 'star-inkwell', name: 'Star Inkwell', icon: '✒', text: 'The first Ward you set each battle costs 0.' },
  { id: 'void-locket', name: 'Void Locket', icon: '◐', text: 'Gain 1 Energy when your Beast falls.' },
  { id: 'orrery-heart', name: 'Orrery Heart', icon: '⚙', text: 'Charge 1 at the start of each battle.' },
  { id: 'beast-bell', name: 'Beast Bell', icon: '♫', text: 'Summon a 4/6 Bell Cub at battle start.' },
  { id: 'meridian-shard', name: 'Meridian Shard', icon: '◆', text: 'Your Rites deal +2 damage.' },
  { id: 'dawn-prism', name: 'Dawn Prism', icon: '☀', text: 'Heal 2 HP at the start of each turn.' },
  { id: 'grave-compass', name: 'Grave Compass', icon: '☠', text: 'Draw 1 card when your Beast falls.' },
  { id: 'aether-flask', name: 'Aether Flask', icon: '⚗', text: 'Start each run room with a free Tonic.' },
  { id: 'final-chart', name: 'The Final Chart', icon: '★', text: '+1 max Energy. The chart is almost complete.' },
];

export const RELIC_BY_ID = new Map(RELIC_DEFINITIONS.map((relic) => [relic.id, relic]));

export function relicById(id) {
  const relic = RELIC_BY_ID.get(id);
  if (!relic) throw new Error(`unknown relic id: ${id}`);
  return relic;
}

export function hasRelic(run, id) {
  return Boolean(run) && Array.isArray(run.relics) && run.relics.includes(id);
}

export function unownedRelics(run) {
  return RELIC_DEFINITIONS.filter((relic) => !hasRelic(run, relic.id));
}

export const TONIC_DEFINITIONS = [
  { id: 'healing-tonic', name: 'Healing Tonic', icon: '✚', text: 'Heal 14 HP.', fx: [['heal', 14]] },
  { id: 'aether-tonic', name: 'Aether Tonic', icon: '⚡', text: 'Gain 2 Energy.', fx: [['energy', 2]] },
  { id: 'starfire-tonic', name: 'Starfire Tonic', icon: '✹', text: 'Deal 12 to ALL enemies.', fx: [['dmgAll', 12]] },
  { id: 'clarity-tonic', name: 'Clarity Tonic', icon: '☁', text: 'Draw 3 cards.', fx: [['draw', 3]] },
  { id: 'stone-tonic', name: 'Stone Tonic', icon: '⬢', text: 'Gain 16 Block.', fx: [['block', 16]] },
  { id: 'eclipse-tonic', name: 'Eclipse Tonic', icon: '●', text: 'Eclipse 5 to ALL enemies.', fx: [['eclipseAll', 5]] },
];

export function tonicById(id) {
  const tonic = TONIC_DEFINITIONS.find((t) => t.id === id);
  if (!tonic) throw new Error(`unknown tonic id: ${id}`);
  return tonic;
}
