// The full card pool: 137 original cards across five categories and six
// archetypes. Every card is data — one row here, resolved by the effect
// engine — so the pool can grow without new code paths per card.
export const CARD_CATEGORIES = ['BEAST', 'RITE', 'WARD', 'CONVERGENCE', 'ASCENSION'];
export const ARCHETYPES = ['NEUTRAL', 'CINDER', 'TIDE', 'BLOOM', 'VOID', 'ORRERY', 'MENAGERIE'];
export const RARITIES = ['COMMON', 'UNCOMMON', 'RARE', 'NAMED STAR'];
export const ARCHETYPE_COLORS = {
  NEUTRAL: '#c9b458', CINDER: '#e0643c', TIDE: '#3c8fe0', BLOOM: '#58b368',
  VOID: '#9a5fd0', ORRERY: '#d0a03c', MENAGERIE: '#e08ab8',
};
export const ARCHETYPE_BLURBS = {
  NEUTRAL: 'Reliable charting tools for any deck.',
  CINDER: 'Eclipse stacks that burn enemies down over time.',
  TIDE: 'Draw, discard, and ride the returning wave.',
  BLOOM: 'Block, Anchor, thorns and patient healing.',
  VOID: 'Exhaust cards and pay HP for raw power.',
  ORRERY: 'Energy, Charge and clockwork cost tricks.',
  MENAGERIE: 'A swarm of beasts that grow stronger together.',
};

const rite = (id, name, arch, cost, rarity, text, fx, extra = {}) =>
  ({ id, name, category: 'RITE', arch, cost, rarity, text, fx, ...extra });
const beast = (id, name, arch, cost, rarity, atk, hp, mag, text, extra = {}) =>
  ({ id, name, category: 'BEAST', arch, cost, rarity, atk, hp, mag, text, fx: [], ...extra });
const ward = (id, name, arch, cost, rarity, trigger, text, fx, extra = {}) =>
  ({ id, name, category: 'WARD', arch, cost, rarity, trigger, text, fx, ...extra });
const fusion = (id, name, archA, archB, rarity, atk, hp, mag, text, extra = {}) =>
  ({ id, name, category: 'CONVERGENCE', arch: archA, materials: [archA, archB], cost: 0, rarity, atk, hp, mag, text, fx: [], ...extra });
const ascension = (id, name, rarity, tribute, summonName, atk, hp, mag, text, extra = {}) =>
  ({ id, name, category: 'ASCENSION', arch: 'NEUTRAL', cost: 1, rarity, tribute, summonName, atk, hp, mag, text, fx: [], exhaust: true, ...extra });

export const CARD_DEFINITIONS = [
  // ---- Neutral core: the tools every cartographer starts with ----
  beast('n01', 'Lantern Pup', 'NEUTRAL', 1, 'COMMON', 5, 7, 2, 'On summon: gain 4 Block.', { onSummon: [['block', 4]] }),
  beast('n02', 'Compass Finch', 'NEUTRAL', 0, 'COMMON', 3, 4, 1, 'On summon: draw 1 card.', { onSummon: [['draw', 1]] }),
  beast('n03', 'Granite Tortoise', 'NEUTRAL', 2, 'COMMON', 4, 16, 3, 'Guard. Each turn: gain 4 Block.', { guard: true, turnBlock: 4 }),
  beast('n04', 'Dusk Heron', 'NEUTRAL', 1, 'COMMON', 6, 6, 2, 'On summon: apply Dim 2.', { onSummon: [['dim', 2]] }),
  beast('n05', 'Emberwing Moth', 'NEUTRAL', 1, 'UNCOMMON', 7, 5, 2, 'On destroy: deal 6 to ALL enemies.', { onDestroy: [['dmgAll', 6]] }),
  beast('n06', 'Zephyr Vixen', 'NEUTRAL', 2, 'UNCOMMON', 9, 8, 3, 'Attacks twice each turn.', { doubleHit: true }),
  rite('n07', 'Surveyor Strike', 'NEUTRAL', 1, 'COMMON', 'Deal 8 damage.', [['dmg', 8]]),
  rite('n08', 'Charted Guard', 'NEUTRAL', 1, 'COMMON', 'Gain 8 Block. Anchor 4.', [['block', 8], ['anchor', 4]]),
  rite('n09', 'Brass Astrolabe', 'NEUTRAL', 1, 'COMMON', 'Gain 9 Block.', [['block', 9]]),
  rite('n10', 'First Meridian', 'NEUTRAL', 0, 'COMMON', 'Draw 1 card, then discard 1.', [['draw', 1], ['discard', 1]]),
  rite('n11', 'Wandering Lantern', 'NEUTRAL', 1, 'UNCOMMON', 'Draw 2 cards. Exhaust.', [['draw', 2]], { exhaust: true }),
  rite('n12', 'Plumb Line', 'NEUTRAL', 1, 'COMMON', 'Apply Fracture 2 to the weakest enemy.', [['fractureWeak', 2]]),
  rite('n13', 'Atlas Index', 'NEUTRAL', 2, 'UNCOMMON', 'Search your deck for a Beast.', [['searchBeast', 1]]),
  rite('n14', 'Pocket Orrery', 'NEUTRAL', 2, 'UNCOMMON', 'Gain 1 Energy. Charge 1.', [['energy', 1], ['charge', 1]]),
  rite('n15', 'Trail Rations', 'NEUTRAL', 2, 'COMMON', 'Heal 9 HP. Exhaust.', [['heal', 9]], { exhaust: true }),
  rite('n16', 'Pawnbroker Compass', 'NEUTRAL', 1, 'COMMON', 'Gain 14 Gold. Draw 1. Exhaust.', [['gold', 14], ['draw', 1]], { exhaust: true }),
  rite('n17', 'Cartographer Vow', 'NEUTRAL', 3, 'RARE', 'Draw 3 cards. Gain 1 Energy.', [['draw', 3], ['energy', 1]]),
  rite('n18', 'Blank Page', 'NEUTRAL', 0, 'UNCOMMON', 'Copy a random card in hand. Exhaust.', [['copyHand', 1]], { exhaust: true }),
  ward('n19', 'Tripwire Constellation', 'NEUTRAL', 1, 'COMMON', 'attack', 'WARD: when an enemy attacks, deal 10 to it.', [['dmgAttacker', 10]]),
  ward('n20', 'Mist Veil', 'NEUTRAL', 1, 'COMMON', 'attack', 'WARD: when an enemy attacks, gain 12 Block.', [['block', 12]]),
  ward('n21', 'Snare of Stars', 'NEUTRAL', 2, 'UNCOMMON', 'buff', 'WARD: when an enemy buffs, apply Dim 3 and Fracture 2 to it.', [['dimAttacker', 3], ['fractureAttacker', 2]]),
  ward('n22', 'Mirror Aegis', 'NEUTRAL', 2, 'UNCOMMON', 'hurt', 'WARD: when you take damage, deal 12 to ALL enemies.', [['dmgAll', 12]]),
  ward('n23', 'Alarm Sigil', 'NEUTRAL', 0, 'COMMON', 'summon', 'WARD: when an enemy summons, draw 2 cards.', [['draw', 2]]),
  ward('n24', 'Second Sunrise', 'NEUTRAL', 2, 'RARE', 'turnStart', 'WARD: at turn start, heal 10 and draw 2.', [['heal', 10], ['draw', 2]]),

  // ---- CINDER: Eclipse stacks and burn finishers ----
  beast('c01', 'Cinder Sprite', 'CINDER', 1, 'COMMON', 6, 6, 2, 'Hits apply Eclipse 2.', { eclipseHit: 2 }),
  beast('c02', 'Ashen Mastiff', 'CINDER', 2, 'COMMON', 9, 9, 3, 'On summon: Eclipse 3 to ALL enemies.', { onSummon: [['eclipseAll', 3]] }),
  beast('c03', 'Pyre Serpent', 'CINDER', 3, 'UNCOMMON', 13, 11, 4, 'Hits apply Eclipse 3.', { eclipseHit: 3 }),
  beast('c04', 'Coal Sprite', 'CINDER', 0, 'COMMON', 3, 3, 1, 'On destroy: Eclipse 4 to a random enemy.', { onDestroy: [['eclipseRandom', 4]] }),
  beast('c05', 'Furnace Colossus', 'CINDER', 4, 'RARE', 16, 18, 6, 'Each turn: Eclipse 2 to ALL enemies.', { turnEclipseAll: 2 }),
  rite('c06', 'Kindling Sigil', 'CINDER', 0, 'COMMON', 'Apply Eclipse 3.', [['eclipse', 3]]),
  rite('c07', 'Stoke the Hearth', 'CINDER', 1, 'COMMON', 'Apply Eclipse 5.', [['eclipse', 5]]),
  rite('c08', 'Wildfire Chart', 'CINDER', 2, 'UNCOMMON', 'Eclipse 3 to ALL enemies.', [['eclipseAll', 3]]),
  rite('c09', 'Backdraft', 'CINDER', 2, 'UNCOMMON', 'Deal damage equal to twice the Eclipse on an enemy.', [['dmgPerEclipse', 2]]),
  rite('c10', 'Cremation Rite', 'CINDER', 1, 'UNCOMMON', 'Destroy your weakest Beast: deal 14 to ALL enemies, draw 1.', [['sacrificeBlast', 14], ['draw', 1]]),
  rite('c11', 'Solar Eruption', 'CINDER', 3, 'RARE', 'Deal 22 damage. Eclipse 5 to ALL enemies. Exhaust.', [['dmg', 22], ['eclipseAll', 5]], { exhaust: true }),
  rite('c12', 'Ashes to Ink', 'CINDER', 1, 'COMMON', 'Discard 1 card. Gain 2 Energy.', [['discard', 1], ['energy', 2]]),
  rite('c13', 'Smoldering Field', 'CINDER', 2, 'UNCOMMON', 'Eclipse 2 to ALL enemies. Draw 1.', [['eclipseAll', 2], ['draw', 1]]),
  ward('c14', 'Ember Trapdoor', 'CINDER', 1, 'COMMON', 'attack', 'WARD: when an enemy attacks, Eclipse 6 to it.', [['eclipseAttacker', 6]]),
  ward('c15', 'Phoenix Ledger', 'CINDER', 2, 'RARE', 'beastDown', 'WARD: when your Beast falls, summon a 8/10 Phoenix token.', [['token', 8, 'Phoenix']]),
  ward('c16', 'Last Bonfire', 'CINDER', 2, 'UNCOMMON', 'hurt', 'WARD: when you take damage, deal 8 to ALL enemies and Eclipse 2 to ALL.', [['dmgAll', 8], ['eclipseAll', 2]]),

  // ---- TIDE: draw and discard engines ----
  beast('t01', 'Tidepool Crab', 'TIDE', 1, 'COMMON', 5, 9, 2, 'Guard. On summon: gain 5 Block.', { guard: true, onSummon: [['block', 5]] }),
  beast('t02', 'Current Eel', 'TIDE', 2, 'COMMON', 8, 8, 3, 'On summon: draw 1, discard 1.', { onSummon: [['draw', 1], ['discard', 1]] }),
  beast('t03', 'Moon Jelly', 'TIDE', 2, 'UNCOMMON', 6, 12, 3, 'Each turn: gain 5 Block.', { turnBlock: 5 }),
  beast('t04', 'Riptide Shark', 'TIDE', 3, 'UNCOMMON', 14, 10, 4, 'On summon: draw 2 cards.', { onSummon: [['draw', 2]] }),
  beast('t05', 'Abyssal Archivist', 'TIDE', 4, 'RARE', 12, 16, 6, 'Each turn: draw 1 card.', { turnDraw: 1 }),
  rite('t06', 'Ebb and Flow', 'TIDE', 1, 'COMMON', 'Draw 2 cards, discard 1.', [['draw', 2], ['discard', 1]]),
  rite('t07', 'Spring Tide', 'TIDE', 2, 'UNCOMMON', 'Draw 3 cards, discard 1.', [['draw', 3], ['discard', 1]]),
  rite('t08', 'Undertow', 'TIDE', 1, 'COMMON', 'Discard 2 cards. Deal 13 damage.', [['discard', 2], ['dmg', 13]]),
  rite('t09', 'Flotsam', 'TIDE', 0, 'COMMON', 'Discard 1 card. Gain 1 Energy.', [['discard', 1], ['energy', 1]]),
  rite('t10', 'Deep Dredge', 'TIDE', 2, 'UNCOMMON', 'Return 2 cards from discard to hand.', [['returnDiscard', 2]]),
  rite('t11', 'Tsunami Ledger', 'TIDE', 3, 'RARE', 'Draw 5, discard 3, gain 2 Energy. Exhaust.', [['draw', 5], ['discard', 3], ['energy', 2]], { exhaust: true }),
  rite('t12', 'Salt Mirror', 'TIDE', 1, 'UNCOMMON', 'Return 1 card from discard to hand. Draw 1.', [['returnDiscard', 1], ['draw', 1]]),
  rite('t13', 'Harbor Lights', 'TIDE', 2, 'COMMON', 'Gain 10 Block. Draw 1.', [['block', 10], ['draw', 1]]),
  ward('t14', 'Whirlpool Ward', 'TIDE', 1, 'COMMON', 'attack', 'WARD: when an enemy attacks, apply Dim 4 to it.', [['dimAttacker', 4]]),
  ward('t15', 'Drowning Bell', 'TIDE', 2, 'UNCOMMON', 'summon', 'WARD: when an enemy summons, deal 12 to ALL enemies.', [['dmgAll', 12]]),
  ward('t16', 'Second Wave', 'TIDE', 1, 'UNCOMMON', 'turnStart', 'WARD: at turn start, draw 3 cards.', [['draw', 3]]),

  // ---- BLOOM: block, Anchor, thorns, healing ----
  beast('b01', 'Mossback Cub', 'BLOOM', 1, 'COMMON', 4, 10, 2, 'Thorns 3. Guard.', { thornsAura: 3, guard: true }),
  beast('b02', 'Briar Stag', 'BLOOM', 2, 'COMMON', 8, 12, 3, 'Thorns 5.', { thornsAura: 5 }),
  beast('b03', 'Canopy Tortoise', 'BLOOM', 3, 'UNCOMMON', 6, 22, 4, 'Guard. Each turn: gain 6 Block.', { guard: true, turnBlock: 6 }),
  beast('b04', 'Pollen Sprite', 'BLOOM', 0, 'COMMON', 2, 5, 1, 'On summon: heal 4 HP.', { onSummon: [['heal', 4]] }),
  beast('b05', 'Worldroot Elder', 'BLOOM', 4, 'RARE', 10, 26, 6, 'Guard. Each turn: heal 3 HP.', { guard: true, healTurn: 3 }),
  rite('b06', 'Thornwall', 'BLOOM', 1, 'COMMON', 'Gain 8 Block. Thorns 4 this battle.', [['block', 8], ['thorns', 4]]),
  rite('b07', 'Photosynthesis', 'BLOOM', 1, 'UNCOMMON', 'Gain 7 Block. Draw 1.', [['block', 7], ['draw', 1]]),
  rite('b08', 'Regrowth', 'BLOOM', 2, 'COMMON', 'Heal 11 HP.', [['heal', 11]]),
  rite('b09', 'Bark Armor', 'BLOOM', 2, 'UNCOMMON', 'Your Beasts gain +3 max HP and heal 6. Gain 6 Block.', [['healBeasts', 6], ['block', 6]]),
  rite('b10', 'Seed Vault', 'BLOOM', 1, 'COMMON', 'Anchor 10. Draw 1.', [['anchor', 10], ['draw', 1]]),
  rite('b11', 'Overgrowth', 'BLOOM', 3, 'RARE', 'Gain 24 Block. Anchor 24. Exhaust.', [['block', 24], ['anchor', 24]], { exhaust: true }),
  rite('b12', 'Compost Rite', 'BLOOM', 1, 'UNCOMMON', 'Exhaust a random hand card. Heal 6, draw 1.', [['exhaustHand', 1], ['heal', 6], ['draw', 1]]),
  rite('b13', 'Sunlit Clearing', 'BLOOM', 2, 'UNCOMMON', 'Heal 7 HP. Gain 7 Block.', [['heal', 7], ['block', 7]]),
  ward('b14', 'Bramble Snare', 'BLOOM', 1, 'COMMON', 'attack', 'WARD: when an enemy attacks, deal 8 to it and Dim 2.', [['dmgAttacker', 8], ['dimAttacker', 2]]),
  ward('b15', 'Rootbind', 'BLOOM', 2, 'UNCOMMON', 'buff', 'WARD: when an enemy buffs, Fracture 3 to it.', [['fractureAttacker', 3]]),
  ward('b16', 'Emergency Pollen', 'BLOOM', 1, 'UNCOMMON', 'hurt', 'WARD: when you take damage, heal 8 and gain 8 Block.', [['heal', 8], ['block', 8]]),

  // ---- VOID: exhaust, sacrifice and HP costs ----
  beast('v01', 'Hollow Acolyte', 'VOID', 1, 'COMMON', 8, 5, 2, 'On summon: lose 2 HP.', { onSummon: [['loseHp', 2]] }),
  beast('v02', 'Gaze of Nothing', 'VOID', 2, 'UNCOMMON', 10, 8, 3, 'On summon: apply Fracture 2.', { onSummon: [['fracture', 2]] }),
  beast('v03', 'Starved Leviathan', 'VOID', 4, 'RARE', 20, 16, 7, 'On summon: lose 4 HP, draw 2.', { onSummon: [['loseHp', 4], ['draw', 2]] }),
  beast('v04', 'Paper Ghost', 'VOID', 0, 'COMMON', 4, 3, 1, 'On destroy: draw 1 card.', { onDestroy: [['draw', 1]] }),
  beast('v05', 'Debt Collector', 'VOID', 2, 'COMMON', 9, 9, 3, 'On destroy: gain 22 Gold.', { onDestroy: [['gold', 22]] }),
  rite('v06', 'Blood Ink', 'VOID', 0, 'COMMON', 'Lose 3 HP. Gain 2 Energy.', [['loseHp', 3], ['energy', 2]]),
  rite('v07', 'Unwrite', 'VOID', 1, 'UNCOMMON', 'Exhaust a random hand card. Draw 2.', [['exhaustHand', 1], ['draw', 2]]),
  rite('v08', 'Event Horizon', 'VOID', 3, 'RARE', 'Deal 27 damage. Lose 6 HP. Exhaust.', [['dmg', 27], ['loseHp', 6]], { exhaust: true }),
  rite('v09', 'Sacrificial Chart', 'VOID', 1, 'COMMON', 'Destroy your weakest Beast: draw 3 cards.', [['sacrificeDraw', 3]]),
  rite('v10', 'Void Tithe', 'VOID', 2, 'UNCOMMON', 'Lose 5 HP. Search your deck for any card.', [['loseHp', 5], ['searchAny', 1]]),
  rite('v11', 'Entropy Field', 'VOID', 2, 'UNCOMMON', 'Fracture 2 to ALL enemies. Deal 7 to ALL.', [['fractureAll', 2], ['dmgAll', 7]]),
  rite('v12', 'Final Erasure', 'VOID', 4, 'RARE', 'Deal 34 damage. Exhaust.', [['dmg', 34]], { exhaust: true }),
  rite('v13', 'Whispering Margin', 'VOID', 1, 'COMMON', 'Deal 8 damage. Draw 1.', [['dmg', 8], ['draw', 1]]),
  ward('v14', 'Grave Lantern', 'VOID', 1, 'UNCOMMON', 'beastDown', 'WARD: when your Beast falls, draw 2 and gain 1 Energy.', [['draw', 2], ['energy', 1]]),
  ward('v15', 'Reversal of Fate', 'VOID', 3, 'RARE', 'hurt', 'WARD: when you take damage, deal 16 to ALL enemies and heal 6.', [['dmgAll', 16], ['heal', 6]]),
  ward('v16', 'Empty Throne', 'VOID', 2, 'UNCOMMON', 'summon', 'WARD: when an enemy summons, summon a 7/9 Wraith token.', [['token', 7, 'Wraith']]),

  // ---- ORRERY: energy, Charge and clockwork tricks ----
  beast('o01', 'Gear Sparrow', 'ORRERY', 1, 'COMMON', 5, 6, 2, 'On summon: Charge 1.', { onSummon: [['charge', 1]] }),
  beast('o02', 'Pendulum Knight', 'ORRERY', 2, 'COMMON', 9, 10, 3, 'Guard. On summon: gain 6 Block.', { guard: true, onSummon: [['block', 6]] }),
  beast('o03', 'Chrono Owl', 'ORRERY', 2, 'UNCOMMON', 7, 9, 3, 'On summon: draw 1, Charge 1.', { onSummon: [['draw', 1], ['charge', 1]] }),
  beast('o04', 'Brass Centaur', 'ORRERY', 3, 'UNCOMMON', 13, 12, 4, 'On summon: gain 1 Energy.', { onSummon: [['energy', 1]] }),
  beast('o05', 'Grand Orrery', 'ORRERY', 5, 'RARE', 15, 20, 7, 'Each turn: gain 1 Energy.', { turnEnergy: 1 }),
  rite('o06', 'Wind the Key', 'ORRERY', 0, 'COMMON', 'Charge 2.', [['charge', 2]]),
  rite('o07', 'Gear Train', 'ORRERY', 1, 'COMMON', 'Draw 2 cards.', [['draw', 2]]),
  rite('o08', 'Counterweight', 'ORRERY', 1, 'UNCOMMON', 'Gain 1 Energy. Draw 1.', [['energy', 1], ['draw', 1]]),
  rite('o09', 'Perpetual Motion', 'ORRERY', 3, 'RARE', 'Charge 3. Draw 2. Exhaust.', [['charge', 3], ['draw', 2]], { exhaust: true }),
  rite('o10', 'Synchronize', 'ORRERY', 2, 'UNCOMMON', 'Your Beasts gain +3 ATK. Draw 1.', [['buffAtk', 3], ['draw', 1]]),
  rite('o11', 'Escapement', 'ORRERY', 1, 'COMMON', 'Deal 7 damage. Charge 1.', [['dmg', 7], ['charge', 1]]),
  rite('o12', 'Overclock', 'ORRERY', 2, 'UNCOMMON', 'Your Beasts gain +5 ATK.', [['buffAtk', 5]]),
  rite('o13', 'Clockwork Field', 'ORRERY', 2, 'UNCOMMON', 'Gain 8 Block. Charge 1. Draw 1.', [['block', 8], ['charge', 1], ['draw', 1]]),
  ward('o14', 'Spring Snare', 'ORRERY', 1, 'COMMON', 'attack', 'WARD: when an enemy attacks, deal 6 to it and gain 1 Energy.', [['dmgAttacker', 6], ['energy', 1]]),
  ward('o15', 'Time Dilation', 'ORRERY', 2, 'RARE', 'buff', 'WARD: when an enemy buffs, Dim 5 to it.', [['dimAttacker', 5]]),
  ward('o16', 'Alarm of Gears', 'ORRERY', 1, 'UNCOMMON', 'turnStart', 'WARD: at turn start, gain 1 Energy and draw 1.', [['energy', 1], ['draw', 1]]),

  // ---- MENAGERIE: the beast swarm ----
  beast('m01', 'Starlight Foal', 'MENAGERIE', 1, 'COMMON', 6, 7, 2, '+2 ATK for each other Beast you control.', { atkPerBeast: 2 }),
  beast('m02', 'Pack Hunter Wolf', 'MENAGERIE', 2, 'COMMON', 8, 9, 3, 'Attacks the weakest enemy.', { huntsWeak: true }),
  beast('m03', 'Twin Comet Cats', 'MENAGERIE', 2, 'UNCOMMON', 5, 5, 2, 'On summon: summon a 5/7 Comet Cat token.', { onSummon: [['token', 5, 'Comet Cat']] }),
  beast('m04', 'Armored Pangolin', 'MENAGERIE', 2, 'COMMON', 6, 15, 3, 'Guard. Takes attacks meant for you.', { guard: true }),
  beast('m05', 'Sky Whale Calf', 'MENAGERIE', 3, 'UNCOMMON', 11, 16, 4, 'On summon: your Beasts gain +3 max HP and heal 6.', { onSummon: [['healBeasts', 6]] }),
  beast('m06', 'Ancient Starbear', 'MENAGERIE', 4, 'RARE', 16, 20, 6, 'On summon: your Beasts gain +3 ATK.', { onSummon: [['buffAtk', 3]] }),
  beast('m07', 'Burrow Mole', 'MENAGERIE', 1, 'COMMON', 5, 8, 2, 'On summon: search your deck for a Beast.', { onSummon: [['searchBeast', 1]] }),
  beast('m08', 'Lantern Jellyfish', 'MENAGERIE', 1, 'UNCOMMON', 4, 8, 2, 'Each turn: draw 1 card.', { turnDraw: 1 }),
  rite('m09', 'Call of the Wild', 'MENAGERIE', 2, 'UNCOMMON', 'Summon a 6/8 Wild Beast token.', [['token', 6, 'Wild Beast']]),
  rite('m10', 'Feeding Time', 'MENAGERIE', 1, 'COMMON', 'Your Beasts gain +4 max HP, heal 8, and gain +2 ATK.', [['healBeasts', 8], ['buffAtk', 2]]),
  rite('m11', 'Alpha Roar', 'MENAGERIE', 2, 'UNCOMMON', 'Your Beasts gain +4 ATK. Dim 2 to ALL enemies.', [['buffAtk', 4], ['dimAll', 2]]),
  rite('m12', 'Evolution Chart', 'MENAGERIE', 3, 'RARE', 'Destroy your weakest Beast: summon a 14/16 token.', [['sacrificeToken', 14]]),
  rite('m13', 'Nesting Grounds', 'MENAGERIE', 2, 'UNCOMMON', 'Search your deck for a Beast. Gain 6 Block.', [['searchBeast', 1], ['block', 6]]),
  ward('m14', 'Ambush Thicket', 'MENAGERIE', 2, 'UNCOMMON', 'attack', 'WARD: when an enemy attacks, summon a 7/9 Thicket Beast token.', [['token', 7, 'Thicket Beast']]),
  ward('m15', 'Shepherd Bell', 'MENAGERIE', 1, 'COMMON', 'beastDown', 'WARD: when your Beast falls, draw 2 cards.', [['draw', 2]]),

  // ---- CONVERGENCE: fuse two Beasts from the field ----
  fusion('f01', 'Steam Leviathan', 'CINDER', 'TIDE', 'UNCOMMON', 16, 16, 6, 'CINDER + TIDE. On summon: Eclipse 3 to ALL.', { onSummon: [['eclipseAll', 3]] }),
  fusion('f02', 'Wildfire Treant', 'CINDER', 'BLOOM', 'UNCOMMON', 14, 22, 6, 'CINDER + BLOOM. Thorns 8. Guard.', { thornsAura: 8, guard: true }),
  fusion('f03', 'Ashen Reaper', 'CINDER', 'VOID', 'RARE', 20, 14, 7, 'CINDER + VOID. Hits apply Eclipse 4.', { eclipseHit: 4 }),
  fusion('f04', 'Furnace Engine', 'CINDER', 'ORRERY', 'UNCOMMON', 15, 18, 6, 'CINDER + ORRERY. Each turn: gain 1 Energy.', { turnEnergy: 1 }),
  fusion('f05', 'Magma Rhino', 'CINDER', 'MENAGERIE', 'UNCOMMON', 18, 18, 6, 'CINDER + MENAGERIE. Guard.', { guard: true }),
  fusion('f06', 'Mangrove Guardian', 'TIDE', 'BLOOM', 'UNCOMMON', 12, 24, 6, 'TIDE + BLOOM. Guard. Each turn: heal 4.', { guard: true, healTurn: 4 }),
  fusion('f07', 'Drowned Oracle', 'TIDE', 'VOID', 'RARE', 14, 16, 7, 'TIDE + VOID. Each turn: draw 1.', { turnDraw: 1 }),
  fusion('f08', 'Tidal Dynamo', 'TIDE', 'ORRERY', 'RARE', 15, 17, 7, 'TIDE + ORRERY. On summon: gain 2 Energy.', { onSummon: [['energy', 2]] }),
  fusion('f09', 'Rotwood Horror', 'BLOOM', 'VOID', 'RARE', 17, 20, 7, 'BLOOM + VOID. Thorns 6.', { thornsAura: 6 }),
  fusion('f10', 'Greenhouse Automaton', 'BLOOM', 'ORRERY', 'UNCOMMON', 13, 22, 6, 'BLOOM + ORRERY. Each turn: gain 8 Block.', { turnBlock: 8 }),
  fusion('f11', 'Paradox Machine', 'VOID', 'ORRERY', 'RARE', 18, 16, 7, 'VOID + ORRERY. On summon: draw 3.', { onSummon: [['draw', 3]] }),
  fusion('f12', 'The Uncharted Star', 'NEUTRAL', 'NEUTRAL', 'NAMED STAR', 24, 24, 9, 'ANY + ANY. Each turn: draw 1, gain 1 Energy.', { turnDraw: 1, turnEnergy: 1 }),

  // ---- ASCENSION: tribute Beasts by total Magnitude ----
  ascension('a01', 'Rite of the First Star', 'RARE', 5, 'Dawn Herald', 15, 15, 6, 'Tribute Magnitude 5+: summon Dawn Herald 15/15.'),
  ascension('a02', 'Rite of the Deep Chart', 'RARE', 6, 'Chart Leviathan', 18, 20, 7, 'Tribute Magnitude 6+: summon Chart Leviathan 18/20.'),
  ascension('a03', 'Rite of Embers', 'NAMED STAR', 7, 'Phoenix Cartographer', 20, 18, 8, 'Tribute Magnitude 7+: summon Phoenix Cartographer 20/18. On summon: Eclipse 4 to ALL enemies.', { onSummon: [['eclipseAll', 4]] }),
  ascension('a04', 'Rite of the Hollow Sky', 'NAMED STAR', 8, 'Void Sovereign', 26, 22, 9, 'Tribute Magnitude 8+: summon Void Sovereign 26/22. On summon: deal 12 to ALL enemies.', { onSummon: [['dmgAll', 12]] }),
  ascension('a05', 'Rite of Seasons', 'NAMED STAR', 7, 'Four-Season Stag', 19, 24, 8, 'Tribute Magnitude 7+: summon Four-Season Stag 19/24. Each turn: heal 5 HP.', { healTurn: 5 }),
  ascension('a06', 'Rite of the Final Meridian', 'NAMED STAR', 10, 'Meridian Dragon', 30, 30, 10, 'Tribute Magnitude 10+: summon Meridian Dragon 30/30.'),
];

export const CARD_BY_ID = new Map(CARD_DEFINITIONS.map((card) => [card.id, card]));
export const DRAFTABLE_CARDS = CARD_DEFINITIONS.filter(
  (card) => card.category !== 'CONVERGENCE',
);
export const CONVERGENCE_POOL = CARD_DEFINITIONS.filter((card) => card.category === 'CONVERGENCE');

export function cardById(id) {
  const card = CARD_BY_ID.get(id);
  if (!card) throw new Error(`unknown card id: ${id}`);
  return card;
}

export function cardsByArchetype(arch) {
  return CARD_DEFINITIONS.filter((card) => card.arch === arch);
}

export function cardsByCategory(category) {
  return CARD_DEFINITIONS.filter((card) => card.category === category);
}

export function poolSummary() {
  const byCategory = {};
  const byArchetype = {};
  const byRarity = {};
  for (const card of CARD_DEFINITIONS) {
    byCategory[card.category] = (byCategory[card.category] || 0) + 1;
    byArchetype[card.arch] = (byArchetype[card.arch] || 0) + 1;
    byRarity[card.rarity] = (byRarity[card.rarity] || 0) + 1;
  }
  return { total: CARD_DEFINITIONS.length, byCategory, byArchetype, byRarity };
}

// Starting decks: ten cards each, tuned so turn one always has a real choice.
export const STARTER_DECKS = {
  mira: ['n07', 'n07', 'n07', 'n08', 'n08', 'n01', 'n04', 'n19', 'c06', 'n10'],
  theo: ['n07', 'n07', 'n08', 'n08', 'b01', 'm01', 'm07', 'n20', 'b06', 'n02'],
};

export const CARTOGRAPHERS = [
  {
    id: 'mira', name: 'MIRA THE EMBER-SCRIBE', hp: 84, energy: 3,
    blurb: 'Starts with Eclipse and a Ward to set. Burns slow, wins late.',
    relic: 'ember-compass',
  },
  {
    id: 'theo', name: 'THEO THE BEAST-KEEPER', hp: 94, energy: 3,
    blurb: 'Starts with four Beasts and thorns. The swarm is the shield.',
    relic: 'shepherd-whistle',
  },
];
