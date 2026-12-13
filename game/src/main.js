// Starfall Cartographer — game controller. Screens: title, cartographer
// select, room chart, battle, rewards, rest, shop, events, treasure, the
// Card Atlas, deck viewer, victory and defeat. Mouse and keyboard both play.
import { cardById, CARTOGRAPHERS, poolSummary } from './card-database.js';
import {
  createRun, startBattle, playCard, endTurn, fuseBeasts, useTonic,
  summonBeast, cardPlayProblem,
} from './combat-engine.js';
import { reachableNodes, nodeById, ROOM_ICONS } from './map-generator.js';
import {
  draftCardChoices, battleGoldReward, draftRelicChoice, draftTonic,
  shopStock, draftEvent, applyAetherFlask, applyEventEffect,
} from './reward-drafter.js';
import { relicById, tonicById } from './relic-effects.js';
import { battleHtml } from './battle-renderer.js';
import { mapHtml } from './map-renderer.js';
import { atlasHtml } from './card-atlas.js';
import { cardHtml, escapeHtml, hpBarHtml } from './card-renderer.js';
import { Sound, setMuted, isMuted, startPad } from './audio-synth.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

const state = {
  screen: 'title',
  run: null,
  battle: null,
  selectedHand: 0,
  targetIdx: 0,
  message: '',
  reward: null,
  shop: null,
  event: null,
  atlasFilter: 'ALL',
  returnScreen: 'title',
  removeMode: false,
  confirmAbandon: false,
  startedAt: Date.now(),
  seedInput: params.get('seed') || 'STAR-137',
};

function starfield() {
  const canvas = document.getElementById('stars');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const resize = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  resize();
  addEventListener('resize', resize);
  const stars = Array.from({ length: 170 }, (_, i) => ({
    x: (i * 7919) % 1000 / 1000, y: (i * 104729) % 1000 / 1000,
    r: 0.6 + ((i * 31) % 10) / 6, tw: (i % 7) / 7,
  }));
  const draw = (time) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const star of stars) {
      const alpha = 0.35 + 0.55 * Math.abs(Math.sin(time / 1400 + star.tw * 6));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(star.x * canvas.width, star.y * canvas.height, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

function topBar() {
  const run = state.run;
  return `<nav class="top-bar">
    <span class="logo">✦ STARFALL CARTOGRAPHER</span>
    ${run ? `<span>♥ HP ${run.hp}/${run.maxHp} · ✧ GOLD ${run.gold} · DECK ${run.deck.length} · ACT ${run.act + 1} · FLOOR ${run.floor + 1} · SEED ${escapeHtml(run.seedText)}</span>` : ''}
    <span class="top-actions">
      <button data-action="open-atlas">CARD ATLAS 137</button>
      ${run ? '<button data-action="open-deck">DECK</button>' : ''}
      <button data-action="open-help">HOW TO PLAY</button>
      <button data-action="toggle-mute">${isMuted() ? 'SOUND OFF' : 'SOUND ON'}</button>
      ${run ? '<button data-action="abandon-run">ABANDON RUN</button>' : ''}
    </span>
  </nav>`;
}

function titleHtml() {
  const summary = poolSummary();
  return `${topBar()}
  <main class="title-screen">
    <div class="title-stars">✦ ☾ ★ ✧ ●</div>
    <h1>STARFALL<br>CARTOGRAPHER</h1>
    <p class="tagline">Chart a collapsing constellation. Draft sigil-cards, summon Beasts,
    set face-down Wards, fuse them by Convergence, and climb three acts of star-rooms to the Last Constellation.</p>
    <p class="feature-line">${summary.total} CARDS · 6 ARCHETYPES · 5 CATEGORIES · 18 RELICS · 3 ACTS · SEEDED RUNS</p>
    <div class="title-actions">
      <label>SEED <input id="seed-input" value="${escapeHtml(state.seedInput)}" maxlength="24"></label>
      <button class="big-button" data-action="choose-cartographer">NEW RUN</button>
      <button class="big-button alt" data-action="open-atlas">CARD ATLAS</button>
      <button class="big-button alt" data-action="open-help">HOW TO PLAY</button>
    </div>
    <p class="title-hint">Mouse: click cards, enemies and rooms. Keyboard: 1–9 play a card, ←/→ select, ↑/↓ target, Enter play, Space end turn.</p>
  </main>`;
}

function cartographerHtml() {
  const cards = CARTOGRAPHERS.map((person) => `
    <article class="cartographer" data-action="start-run" data-id="${person.id}" role="button" tabindex="0">
      <div class="cartographer-face">${person.id === 'mira' ? '☾' : '♞'}</div>
      <h3>${person.name}</h3>
      <p>♥ HP ${person.hp} · ENERGY ${person.energy}/turn</p>
      <p>${escapeHtml(person.blurb)}</p>
      <p class="starting-relic">Starting relic: ${escapeHtml(relicById(person.relic).name)} — ${escapeHtml(relicById(person.relic).text)}</p>
      <button class="big-button">CLIMB AS ${person.id.toUpperCase()}</button>
    </article>`).join('');
  return `${topBar()}<main class="center-screen"><h2>CHOOSE YOUR CARTOGRAPHER</h2>
    <p>Seed <strong>${escapeHtml(state.seedInput)}</strong> — the same seed always charts the same road.</p>
    <div class="cartographer-row">${cards}</div></main>`;
}

function helpHtml() {
  return `${topBar()}<main class="center-screen help-screen"><h2>HOW TO PLAY</h2>
  <div class="help-grid">
    <section><h3>THE CLIMB</h3><p>Pick a glowing room on the chart. ⚔ BATTLE, ☠ ELITE, ☾ REST, ✦ SHOP,
    ? EVENT and ◆ TREASURE rooms lead upward to the ★ BOSS. Beat three bosses to finish the chart.
    Death ends the run — that is the roguelike bargain.</p></section>
    <section><h3>BATTLE</h3><p>You draw 5 cards and gain ENERGY each turn. Click a card to play it;
    click an enemy to target it. Enemy INTENT labels show exactly what happens next turn — plan around them.
    Your Beasts attack when you END TURN. Block absorbs damage, then fades unless you have Anchor. Each new act attunes you: +1 max Energy.
    After each battle you recover 8 HP, and defeating an act boss restores 40% of your max HP.</p></section>
    <section><h3>THE FIVE CATEGORIES</h3><p>♞ BEAST allies stay on the field (max 3). ✒ RITE effects resolve at once.
    ⛨ WARD cards are set face-down and trigger on enemy actions — several Wards resolve as a CHAIN, last set first.
    ⚭ CONVERGENCE fuses two Beasts of matching archetypes. ☀ ASCENSION tributes Beasts by total Magnitude.</p></section>
    <section><h3>STATUSES</h3><p>ECLIPSE burns each turn. DIM weakens enemy attacks. FRACTURE makes an enemy
    take more damage. CHARGE is Energy next turn. THORNS reflects damage. GUARD Beasts take attacks for you.</p></section>
    <section><h3>KEYBOARD</h3><p>Tab moves between rooms, cards and buttons; Enter or Space chooses the
    focused one, so the whole climb plays by keyboard alone. In battle, 1–9 play that hand card, ←/→ move
    selection, ↑/↓ change target, Enter plays the selected card, Space or E ends the turn. A opens the Atlas,
    D shows your deck, and Esc closes overlays or asks before abandoning the run.</p></section>
    <section><h3>DRAFTING</h3><p>After each battle choose 1 of 3 cards (or skip). Six archetypes —
    CINDER, TIDE, BLOOM, VOID, ORRERY, MENAGERIE — reward committing to a theme. Rest to heal or upgrade,
    shop to buy and remove, and keep Tonics for the boss.</p></section>
  </div>
  <button class="big-button" data-action="go-back">BACK</button></main>`;
}

function mapScreenHtml() {
  const run = state.run;
  const map = run.maps[run.act];
  const reachable = reachableNodes(map, run.currentNodeId);
  return `${topBar()}<main class="map-screen">
    <h2>${escapeHtml(map.name)}</h2>
    <p class="map-hint">${run.currentNodeId ? 'Choose the next glowing room. The ★ BOSS waits at the top.' : 'Choose your first room at the bottom of the chart.'}
    Reachable now: ${reachable.map((n) => `${ROOM_ICONS[n.type]} ${n.type}`).join(' · ')}</p>
    <div class="map-frame">${mapHtml(map, run.currentNodeId)}</div>
    <p class="map-legend">⚔ BATTLE &nbsp; ☠ ELITE (relic) &nbsp; ☾ REST &nbsp; ✦ SHOP &nbsp; ? EVENT &nbsp; ◆ TREASURE (relic) &nbsp; ★ BOSS — the run ends beyond it</p>
  </main>`;
}

function rewardHtml() {
  const reward = state.reward;
  const choices = reward.choices.map((id, index) => cardHtml(cardById(id), {
    attrs: `data-action="take-reward-card" data-index="${index}" role="button" tabindex="0"`,
  })).join('');
  return `${topBar()}<main class="center-screen"><h2>VICTORY — CHOOSE A CARD</h2>
    <p class="reward-line">✧ +${reward.gold} GOLD${reward.tonic ? ` · Tonic found: ${escapeHtml(tonicById(reward.tonic).name)}` : ''}${reward.relic ? ` · Relic: ${escapeHtml(relicById(reward.relic).name)}` : ''}</p>
    <div class="choice-row">${choices}</div>
    <button class="big-button alt" data-action="skip-reward">SKIP — TAKE NOTHING</button></main>`;
}

function restHtml() {
  const run = state.run;
  const healAmount = Math.floor(run.maxHp * 0.3);
  const upgradable = run.deck.map((entry, index) => ({ entry, index })).filter(({ entry }) => !entry.upgraded);
  return `${topBar()}<main class="center-screen"><h2>☾ REST SITE</h2>
    ${hpBarHtml(run.hp, run.maxHp, 'HP')}
    <div class="choice-row">
      <button class="big-button" data-action="rest-heal">REST — HEAL ${healAmount} HP</button>
    </div>
    <h3>OR UPGRADE A CARD (+40% numbers, Beasts +2/+3)</h3>
    <div class="deck-grid">${upgradable.map(({ entry, index }) => cardHtml(cardById(entry.id), {
      small: true, attrs: `data-action="rest-upgrade" data-index="${index}" role="button" tabindex="0"`,
    })).join('') || '<p>Every card is already upgraded.</p>'}</div></main>`;
}

function shopHtml() {
  const run = state.run;
  const items = state.shop.map((item, index) => {
    if (item.sold) return `<div class="shop-item sold">SOLD</div>`;
    if (item.kind === 'card') {
      return `<div class="shop-item">${cardHtml(cardById(item.id), { small: true })}
        <button data-action="buy-item" data-index="${index}" ${run.gold < item.price ? 'disabled' : ''}>BUY ✧ ${item.price}</button></div>`;
    }
    const label = item.kind === 'relic' ? `${relicById(item.id).icon} ${relicById(item.id).name}<br><small>${escapeHtml(relicById(item.id).text)}</small>`
      : item.kind === 'tonic' ? `${tonicById(item.id).icon} ${tonicById(item.id).name}<br><small>${escapeHtml(tonicById(item.id).text)}</small>`
      : item.kind === 'remove' ? '✂ REMOVE A CARD<br><small>Thin your deck forever.</small>'
      : '✚ FIELD MEDIC<br><small>Heal 25 HP.</small>';
    return `<div class="shop-item shop-service"><div>${label}</div>
      <button data-action="buy-item" data-index="${index}" ${run.gold < item.price ? 'disabled' : ''}>BUY ✧ ${item.price}</button></div>`;
  }).join('');
  const removeList = state.removeMode ? `<h3>CHOOSE A CARD TO REMOVE</h3><div class="deck-grid">${
    run.deck.map((entry, index) => cardHtml(cardById(entry.id), {
      small: true, upgraded: entry.upgraded,
      attrs: `data-action="remove-card" data-index="${index}" role="button" tabindex="0"`,
    })).join('')}</div>` : '';
  return `${topBar()}<main class="center-screen"><h2>✦ THE CHART-SELLER</h2>
    <p>You carry ✧ ${run.gold} GOLD.</p>
    <div class="shop-row">${items}</div>${removeList}
    <button class="big-button" data-action="leave-room">LEAVE SHOP</button></main>`;
}

function eventHtml() {
  const event = state.event;
  return `${topBar()}<main class="center-screen"><h2>? ${escapeHtml(event.title)}</h2>
    <p class="event-body">${escapeHtml(event.body)}</p>
    <div class="event-choices">${event.choices.map((choice, index) => `
      <button class="event-choice" data-action="event-choice" data-index="${index}">${escapeHtml(choice.label)}</button>`).join('')}
    </div>${state.message ? `<p class="battle-message">${escapeHtml(state.message)}</p>` : ''}</main>`;
}

function treasureHtml() {
  const relic = relicById(state.reward.relic);
  return `${topBar()}<main class="center-screen"><h2>◆ TREASURE</h2>
    <div class="treasure-relic"><div class="treasure-icon">${relic.icon}</div>
    <h3>${escapeHtml(relic.name)}</h3><p>${escapeHtml(relic.text)}</p></div>
    <button class="big-button" data-action="leave-room">TAKE IT AND CLIMB</button></main>`;
}

function deckHtml() {
  const run = state.run;
  const byArch = {};
  for (const entry of run.deck) {
    const arch = cardById(entry.id).arch;
    byArch[arch] = (byArch[arch] || 0) + 1;
  }
  const composition = Object.entries(byArch).map(([arch, n]) => `${arch} ${n}`).join(' · ');
  return `${topBar()}<main class="center-screen"><h2>YOUR DECK — ${run.deck.length} CARDS</h2>
    <p>${composition}</p>
    <div class="deck-grid">${run.deck.map((entry) => cardHtml(cardById(entry.id), { small: true, upgraded: entry.upgraded })).join('')}</div>
    <button class="big-button" data-action="go-back">BACK</button></main>`;
}

function endScreenHtml(victory) {
  const run = state.run;
  const minutes = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000));
  const stats = run.stats;
  return `${topBar()}<main class="center-screen end-screen">
    <div class="title-stars">${victory ? '★ ✦ ☀ ✦ ★' : '● ☾ ●'}</div>
    <h1>${victory ? 'THE CHART IS COMPLETE' : 'THE CHART GOES DARK'}</h1>
    <p>${victory
      ? 'The Last Constellation holds. Every star you charted stays lit because you climbed.'
      : `The constellation collapses on floor ${run.floor + 1}. The seed remembers the road — try it again.`}</p>
    <div class="run-stats">
      <span>FLOOR REACHED<strong>${run.floor + 1}</strong></span>
      <span>CARDS PLAYED<strong>${stats.cardsPlayed}</strong></span>
      <span>DAMAGE DEALT<strong>${stats.damageDealt}</strong></span>
      <span>BATTLES WON<strong>${stats.battlesWon}</strong></span>
      <span>BEASTS SUMMONED<strong>${stats.beastsSummoned}</strong></span>
      <span>WARDS TRIGGERED<strong>${stats.wardsTriggered}</strong></span>
      <span>FUSIONS<strong>${stats.fusions}</strong></span>
      <span>ASCENSIONS<strong>${stats.ascensions}</strong></span>
      <span>DECK SIZE<strong>${run.deck.length}</strong></span>
      <span>TIME<strong>${minutes} MIN</strong></span>
    </div>
    <button class="big-button" data-action="back-to-title">NEW RUN</button></main>`;
}

function abandonConfirmHtml() {
  if (!state.confirmAbandon) return '';
  return `<div class="confirm-backdrop" role="alertdialog" aria-label="Abandon this run">
    <div class="confirm-box">
      <h2>ABANDON THIS RUN?</h2>
      <p>The chart, deck and relics of this climb will be lost.</p>
      <div class="confirm-actions">
        <button class="big-button" data-action="cancel-abandon">KEEP CLIMBING</button>
        <button class="big-button alt" data-action="confirm-abandon">ABANDON RUN</button>
      </div>
    </div>
  </div>`;
}

function render() {
  // Keyboard players keep their place: remember which control had focus
  // before the screen is redrawn and hand focus back to its successor.
  const active = document.activeElement;
  const focusKey = active && active.dataset && active.dataset.action
    ? [active.dataset.action, active.dataset.index || '', active.dataset.node || '', active.dataset.id || ''].join('|')
    : null;
  const screens = {
    title: titleHtml,
    cartographer: cartographerHtml,
    help: () => helpHtml(),
    map: mapScreenHtml,
    battle: () => battleHtml(state),
    reward: rewardHtml,
    rest: restHtml,
    shop: shopHtml,
    event: eventHtml,
    treasure: treasureHtml,
    deck: deckHtml,
    atlas: () => `${topBar()}<main class="atlas-screen">${atlasHtml(state.atlasFilter)}
      <button class="big-button" data-action="go-back">BACK</button></main>`,
    victory: () => endScreenHtml(true),
    defeat: () => endScreenHtml(false),
  };
  app.innerHTML = (screens[state.screen] || titleHtml)() + abandonConfirmHtml();
  window.scrollTo(0, 0);
  if (state.confirmAbandon) {
    const keep = app.querySelector('[data-action="cancel-abandon"]');
    if (keep) keep.focus();
  } else if (focusKey) {
    const [action, index, node, id] = focusKey.split('|');
    const selector = `[data-action="${action}"]`
      + (index ? `[data-index="${index}"]` : '')
      + (node ? `[data-node="${node}"]` : '')
      + (id ? `[data-id="${id}"]` : '');
    const successor = app.querySelector(selector);
    if (successor) successor.focus();
  }
}

function goTo(screen) {
  state.screen = screen;
  render();
}

function openOverlay(screen) {
  if (state.screen !== 'atlas' && state.screen !== 'deck' && state.screen !== 'help') {
    state.returnScreen = state.screen;
  }
  goTo(screen);
}

function startRun(characterId) {
  state.run = createRun(state.seedInput || 'STAR-137', characterId);
  state.startedAt = Date.now();
  state.battle = null;
  state.message = '';
  state.confirmAbandon = false;
  Sound.summon();
  startPad();
  goTo('map');
}

function enterRoom(nodeId) {
  const run = state.run;
  const map = run.maps[run.act];
  const node = nodeById(map, nodeId);
  if (!node) return;
  run.currentNodeId = nodeId;
  node.visited = true;
  run.floor = run.act * 8 + node.row;
  state.message = '';
  const flaskTonic = applyAetherFlask(run);
  if (flaskTonic) state.message = `Aether Flask: free Tonic gained — ${tonicById(flaskTonic).name}.`;
  if (node.type === 'BATTLE' || node.type === 'ELITE' || node.type === 'BOSS') {
    state.battle = startBattle(run, node.type);
    state.targetIdx = 0;
    state.selectedHand = 0;
    Sound.turn();
    goTo('battle');
  } else if (node.type === 'REST') {
    goTo('rest');
  } else if (node.type === 'SHOP') {
    state.shop = shopStock(run.rng, run);
    state.removeMode = false;
    goTo('shop');
  } else if (node.type === 'EVENT') {
    state.event = draftEvent(run.rng);
    goTo('event');
  } else if (node.type === 'TREASURE') {
    const relic = draftRelicChoice(run.rng, run);
    if (relic) run.relics.push(relic);
    state.reward = { relic: relic || run.relics[0] };
    Sound.gold();
    goTo('treasure');
  }
}

function afterRoom() {
  const run = state.run;
  const node = nodeById(run.maps[run.act], run.currentNodeId);
  if (node && node.type === 'BOSS') {
    if (run.act >= 2) {
      run.finished = true;
      run.victory = true;
      Sound.victory();
      goTo('victory');
      return;
    }
    run.act += 1;
    run.currentNodeId = null;
    run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.4));
    state.message = '';
  }
  goTo('map');
}

function finishBattleIfOver() {
  const battle = state.battle;
  if (!battle || !battle.over) return false;
  const run = state.run;
  if (!battle.won) {
    Sound.defeat();
    goTo('defeat');
    return true;
  }
  run.stats.battlesWon += 1;
  if (battle.roomType === 'ELITE') run.stats.elitesSlain += 1;
  let gold = battleGoldReward(run.rng, battle.roomType, run.act);
  if (run.relics.includes('gilded-sextant')) gold = Math.round(gold * 1.25);
  run.gold += gold;
  run.hp = Math.min(run.maxHp, run.hp + 8); // field dressing after every battle
  if (run.relics.includes('moss-amulet')) run.hp = Math.min(run.maxHp, run.hp + 4);
  let tonic = null;
  if (run.rng.chance(0.45) || battle.roomType !== 'BATTLE') {
    tonic = draftTonic(run.rng);
    const slot = run.tonics.indexOf(null);
    if (slot >= 0) run.tonics[slot] = tonic;
    else tonic = null;
  }
  let relic = null;
  if (battle.roomType === 'ELITE' || battle.roomType === 'BOSS') {
    relic = draftRelicChoice(run.rng, run);
    if (relic) run.relics.push(relic);
  }
  state.reward = {
    gold, tonic, relic,
    choices: draftCardChoices(run.rng, run, 3, battle.roomType === 'BATTLE' ? 0 : 8),
  };
  Sound.victory();
  goTo('reward');
  return true;
}

function playHandCard(index) {
  const battle = state.battle;
  if (!battle) return;
  const problem = cardPlayProblem(battle, index);
  if (problem) {
    state.message = problem;
    render();
    return;
  }
  const entry = battle.hand[index];
  const card = cardById(entry.id);
  const result = playCard(battle, index, state.targetIdx);
  if (!result.ok) {
    state.message = result.problem;
  } else {
    state.message = '';
    if (card.category === 'BEAST') Sound.summon();
    else if (card.category === 'WARD') Sound.ward();
    else if (card.category === 'ASCENSION') Sound.bigHit();
    else Sound.cardSnap();
    const living = battle.enemies.findIndex((enemy) => enemy.hp > 0);
    if (battle.enemies[state.targetIdx]?.hp <= 0 && living >= 0) state.targetIdx = living;
    state.selectedHand = Math.max(0, Math.min(state.selectedHand, battle.hand.length - 1));
  }
  if (!finishBattleIfOver()) render();
}

const actions = {
  'choose-cartographer': () => {
    const input = document.getElementById('seed-input');
    if (input && input.value.trim()) state.seedInput = input.value.trim();
    Sound.click();
    goTo('cartographer');
  },
  'start-run': (el) => startRun(el.dataset.id),
  'open-atlas': () => openOverlay('atlas'),
  'open-deck': () => { if (state.run) openOverlay('deck'); },
  'open-help': () => openOverlay('help'),
  'go-back': () => goTo(state.returnScreen || 'title'),
  'back-to-title': () => { state.run = null; state.battle = null; state.confirmAbandon = false; goTo('title'); },
  'abandon-run': () => { if (state.run) { state.confirmAbandon = true; render(); } },
  'cancel-abandon': () => { state.confirmAbandon = false; render(); },
  'confirm-abandon': () => {
    state.run = null;
    state.battle = null;
    state.reward = null;
    state.shop = null;
    state.event = null;
    state.confirmAbandon = false;
    goTo('title');
  },
  'toggle-mute': () => { setMuted(!isMuted()); render(); },
  'atlas-filter': (el) => { state.atlasFilter = el.dataset.filter; render(); },
  'enter-room': (el) => { Sound.click(); enterRoom(el.dataset.node); },
  'target-enemy': (el) => {
    const index = Number(el.dataset.index);
    // A destroyed enemy can never become the target; cards would
    // otherwise fly silently at a different enemy than the one clicked.
    if (!state.battle || !state.battle.enemies[index] || state.battle.enemies[index].hp <= 0) return;
    state.targetIdx = index;
    render();
  },
  'play-card': (el) => playHandCard(Number(el.dataset.index)),
  'end-turn': () => {
    if (!state.battle) return;
    endTurn(state.battle);
    Sound.turn();
    state.selectedHand = 0;
    const living = state.battle.enemies.findIndex((enemy) => enemy.hp > 0);
    if (living >= 0) state.targetIdx = living;
    if (!finishBattleIfOver()) render();
  },
  'fuse': (el) => {
    const result = fuseBeasts(state.battle, el.dataset.fusion, el.dataset.beasts.split(','));
    state.message = result.ok ? '' : result.problem;
    if (result.ok) Sound.bigHit();
    if (!finishBattleIfOver()) render();
  },
  'use-tonic': (el) => {
    const result = useTonic(state.battle, Number(el.dataset.index), state.targetIdx);
    state.message = result.ok ? '' : result.problem;
    if (result.ok) Sound.heal();
    if (!finishBattleIfOver()) render();
  },
  'take-reward-card': (el) => {
    const id = state.reward.choices[Number(el.dataset.index)];
    state.run.deck.push({ uid: `card-reward-${state.run.deck.length}-${id}`, id, upgraded: false });
    Sound.cardSnap();
    afterRoom();
  },
  'skip-reward': () => afterRoom(),
  'rest-heal': () => {
    const run = state.run;
    run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
    Sound.heal();
    afterRoom();
  },
  'rest-upgrade': (el) => {
    state.run.deck[Number(el.dataset.index)].upgraded = true;
    Sound.ward();
    afterRoom();
  },
  'buy-item': (el) => {
    const item = state.shop[Number(el.dataset.index)];
    const run = state.run;
    if (!item || item.sold || run.gold < item.price) return;
    if (item.kind === 'remove') {
      run.gold -= item.price;
      run.removals += 1;
      item.sold = true;
      state.removeMode = true;
      render();
      return;
    }
    run.gold -= item.price;
    item.sold = true;
    if (item.kind === 'card') run.deck.push({ uid: `card-shop-${run.deck.length}-${item.id}`, id: item.id, upgraded: false });
    if (item.kind === 'relic') run.relics.push(item.id);
    if (item.kind === 'tonic') {
      const slot = run.tonics.indexOf(null);
      if (slot >= 0) run.tonics[slot] = item.id;
    }
    if (item.kind === 'heal') run.hp = Math.min(run.maxHp, run.hp + 25);
    Sound.gold();
    render();
  },
  'remove-card': (el) => {
    state.run.deck.splice(Number(el.dataset.index), 1);
    state.removeMode = false;
    Sound.click();
    render();
  },
  'leave-room': () => afterRoom(),
  'event-choice': (el) => {
    const choice = state.event.choices[Number(el.dataset.index)];
    state.message = applyEventEffect(state.run, choice.effect);
    Sound.click();
    // Show the outcome, then continue on the next click of the button below.
    app.innerHTML = `${topBar()}<main class="center-screen"><h2>? ${escapeHtml(state.event.title)}</h2>
      <p class="event-body">${escapeHtml(state.message)}</p>
      <button class="big-button" data-action="leave-room">CLIMB ON</button></main>`;
  },
};

// Double-click guard: every action redraws the whole screen, so a fast
// second click lands on whatever slid into the same spot — the next hand
// card, the next map room, a second END TURN. The same control firing
// again within a beat is treated as one intent, not two.
let lastActionSignature = '';
let lastActionAt = 0;
function runAction(el, event) {
  if (!el || el.disabled) return;
  const signature = [el.dataset.action, el.dataset.index || '', el.dataset.node || '',
    el.dataset.id || '', el.dataset.fusion || ''].join('|');
  const now = Date.now();
  if (signature === lastActionSignature && now - lastActionAt < 350) return;
  lastActionSignature = signature;
  lastActionAt = now;
  const handler = actions[el.dataset.action];
  if (handler) handler(el, event);
}

document.addEventListener('click', (event) => {
  runAction(event.target.closest('[data-action]'), event);
});

document.addEventListener('keydown', (event) => {
  if (event.target && event.target.tagName === 'INPUT') return;
  const key = event.key;
  if (key === 'Escape') {
    // Esc never throws a run away: it closes overlays, backs out of the
    // cartographer choice, or asks before abandoning a run in progress.
    if (state.confirmAbandon) actions['cancel-abandon']();
    else if (state.screen === 'atlas' || state.screen === 'deck' || state.screen === 'help') actions['go-back']();
    else if (state.screen === 'cartographer') goTo('title');
    else if (state.run && state.screen !== 'victory' && state.screen !== 'defeat') actions['abandon-run']();
    return;
  }
  if (state.confirmAbandon) {
    if (key === 'Enter' || key === ' ') {
      const el = event.target.closest ? event.target.closest('[data-action]') : null;
      if (el && el.tagName !== 'BUTTON') { event.preventDefault(); runAction(el, event); }
    }
    return;
  }
  // Enter / Space on a focused control activates that control and only
  // that control. Buttons fire natively; role="button" cards, rooms and
  // choices are activated here. Either way the battle shortcuts below
  // must not also play a card or end the turn.
  if (key === 'Enter' || key === ' ') {
    const el = event.target.closest ? event.target.closest('[data-action]') : null;
    if (el) {
      if (el.tagName !== 'BUTTON') {
        event.preventDefault();
        if (!event.repeat) runAction(el, event);
      }
      return;
    }
  }
  if (event.repeat && (key === 'Enter' || key === ' ' || /^[1-9eE]$/.test(key))) return;
  if (key.toLowerCase() === 'a') { openOverlay('atlas'); return; }
  if (key.toLowerCase() === 'd' && state.run) { openOverlay('deck'); return; }
  if (state.screen !== 'battle' || !state.battle) {
    if (key === 'Enter' && state.screen === 'title') actions['choose-cartographer']();
    return;
  }
  const battle = state.battle;
  if (/^[1-9]$/.test(key)) {
    const index = Number(key) - 1;
    if (index < battle.hand.length) playHandCard(index);
  } else if (key === 'ArrowLeft') {
    state.selectedHand = Math.max(0, state.selectedHand - 1);
    render();
  } else if (key === 'ArrowRight') {
    state.selectedHand = Math.min(battle.hand.length - 1, state.selectedHand + 1);
    render();
  } else if (key === 'ArrowUp' || key === 'ArrowDown') {
    const living = battle.enemies.map((enemy, i) => (enemy.hp > 0 ? i : -1)).filter((i) => i >= 0);
    const pos = living.indexOf(state.targetIdx);
    const next = living[(pos + (key === 'ArrowDown' ? 1 : -1) + living.length) % living.length];
    if (next !== undefined) state.targetIdx = next;
    render();
  } else if (key === 'Enter') {
    if (battle.hand.length) playHandCard(state.selectedHand);
  } else if (key === ' ' || key.toLowerCase() === 'e') {
    event.preventDefault();
    actions['end-turn']();
  }
});

// ---- Screenshot states: deterministic frames for the entry dossier ----
function shotRun() {
  const run = createRun('STAR-137', 'mira');
  run.gold = 148;
  run.relics = ['ember-compass', 'iron-astrolabe', 'tide-lantern'];
  run.tonics = ['healing-tonic', 'aether-tonic', null];
  return run;
}

function markVisitedPath(run, upToRow) {
  const map = run.maps[run.act];
  let current = map.nodes.find((node) => node.row === 0);
  for (let row = 0; row <= upToRow && current; row++) {
    current.visited = true;
    run.currentNodeId = current.id;
    const nextId = current.next[0];
    current = nextId ? nodeById(map, nextId) : null;
  }
  run.floor = run.act * 8 + upToRow;
}

function setupShot(name) {
  const run = shotRun();
  state.run = run;
  if (name === 'map') {
    markVisitedPath(run, 3);
    state.screen = 'map';
    return;
  }
  if (name === 'atlas') {
    state.screen = 'atlas';
    return;
  }
  if (name === 'boss') {
    run.act = 2;
    run.hp = 58;
    run.relics = ['ember-compass', 'final-chart', 'meridian-shard', 'dawn-prism'];
    markVisitedPath(run, 7);
    state.battle = startBattle(run, 'BOSS');
    summonBeast(state.battle, cardById('c03'), {});
    summonBeast(state.battle, cardById('b03'), {});
    state.battle.hand = ['c11', 'v08', 'b11', 'o09', 'a03'].map((id, i) => ({ uid: `shot-${i}`, id, upgraded: i === 0 }));
    state.battle.energy = 6;
    state.battle.maxEnergy = 6;
    state.battle.log.push('BOSS INTENT shown above — plan the turn around it.');
    state.screen = 'battle';
    return;
  }
  // Cover: mid-battle with every required element in one frame.
  run.hp = 61;
  markVisitedPath(run, 3);
  state.battle = startBattle(run, 'BATTLE');
  const battle = state.battle;
  battle.enemies = battle.enemies.slice(0, 2);
  if (battle.enemies.length < 2) {
    battle.enemies.push({ ...battle.enemies[0], uid: 'shot-enemy-2', name: 'Pale Lantern', kind: 'lantern', hp: 24, maxHp: 24 });
  }
  battle.enemies[0].name = 'Chart Gnawer';
  battle.enemies[0].kind = 'gnawer';
  battle.enemies[0].hp = 27;
  battle.enemies[0].maxHp = 38;
  battle.enemies[0].eclipse = 4;
  battle.enemies[0].pattern = [['ATTACK', 12]];
  battle.enemies[0].patternIdx = 0;
  battle.enemies[1].name = 'Pale Lantern';
  battle.enemies[1].kind = 'lantern';
  battle.enemies[1].pattern = [['BUFF', 3]];
  battle.enemies[1].patternIdx = 0;
  battle.enemies[1].hp = 21;
  battle.enemies[1].maxHp = 26;
  summonBeast(battle, cardById('c02'), {});
  battle.wards.push({ card: cardById('n19'), entry: { uid: 'shot-ward', id: 'n19', upgraded: false } });
  battle.wardSetCount = 1;
  battle.hand = ['n07', 'c08', 'm01', 'n20', 'o07'].map((id, i) => ({ uid: `shot-hand-${i}`, id, upgraded: i === 1 }));
  battle.energy = 3;
  battle.maxEnergy = 3;
  battle.block = 8;
  battle.turn = 3;
  battle.log = [
    'Ashen Mastiff joins the field (9 ATK / 9 HP / Magnitude 3).',
    'WARD SET face-down: Tripwire Constellation waits for its trigger.',
    'Eclipse burns Chart Gnawer for 4.',
    '— Turn 3: ENERGY 3/3, hand of 5. —',
  ];
  state.screen = 'battle';
}

starfield();
const shot = params.get('shot');
if (shot) setupShot(shot);
render();
