// Battle screen rendering: enemies with big INTENT labels, your Beasts and
// set Wards, the hand, ENERGY orb, deck piles and the mini MAP rail — every
// required element visible in one frame.
import { cardById } from './card-database.js';
import { enemyIntentForTurn, cardPlayProblem, availableFusions } from './combat-engine.js';
import { relicById, tonicById } from './relic-effects.js';
import { cardHtml, creatureSvg, enemySvg, escapeHtml, hpBarHtml } from './card-renderer.js';
import { miniMapRailHtml } from './map-renderer.js';

const INTENT_ICON = { ATTACK: '⚔', DEFEND: '⛨', BUFF: '⬆', DEBUFF: '⬇', SUMMON: '✚' };

export function intentHtml(enemy) {
  const intent = enemyIntentForTurn(enemy);
  const detail = intent.type === 'ATTACK' ? ` ${intent.shown}`
    : intent.type === 'SUMMON' ? ' MITE'
    : ` +${intent.amount}`;
  return `<div class="intent intent-${intent.type.toLowerCase()}" title="Enemy intent next turn">
    ${INTENT_ICON[intent.type]} INTENT: ${intent.type}${detail}
  </div>`;
}

function statusChips(enemy) {
  const chips = [];
  if (enemy.eclipse) chips.push(`<span class="chip chip-eclipse">ECLIPSE ${enemy.eclipse}</span>`);
  if (enemy.dim) chips.push(`<span class="chip chip-dim">DIM ${enemy.dim}</span>`);
  if (enemy.fracture) chips.push(`<span class="chip chip-fracture">FRACTURE ${enemy.fracture}</span>`);
  if (enemy.atkBonus) chips.push(`<span class="chip chip-buff">ATK +${enemy.atkBonus}</span>`);
  if (enemy.block) chips.push(`<span class="chip chip-block">BLOCK ${enemy.block}</span>`);
  return chips.join('');
}

export function battleHtml(state) {
  const { run, battle, selectedHand, targetIdx, message } = state;
  const enemies = battle.enemies.map((enemy, index) => `
    <div class="enemy ${enemy.hp <= 0 ? 'enemy-dead' : ''} ${index === targetIdx && enemy.hp > 0 ? 'enemy-targeted' : ''} ${enemy.boss ? 'enemy-boss' : ''}"
      ${enemy.hp > 0 ? `data-action="target-enemy" data-index="${index}" role="button" tabindex="0" title="Click to target"` : 'title="Destroyed"'}>
      ${enemy.hp > 0 ? intentHtml(enemy) : '<div class="intent intent-dead">DESTROYED</div>'}
      ${enemySvg(enemy.kind, enemy.boss)}
      <div class="enemy-name">${escapeHtml(enemy.name)}</div>
      ${hpBarHtml(Math.max(0, enemy.hp), enemy.maxHp, 'HP')}
      <div class="chips">${statusChips(enemy)}</div>
    </div>`).join('');

  const beasts = battle.beasts.map((beast) => `
    <div class="beast" title="${escapeHtml(beast.name)}">
      ${creatureSvg(beast.arch, 'BEAST')}
      <div class="beast-name">${escapeHtml(beast.name)}</div>
      <div class="beast-stats">ATK ${beast.atk} · HP ${beast.hp}/${beast.maxHp} · MAG ${beast.mag}${beast.guard ? ' · GUARD' : ''}</div>
      ${hpBarHtml(Math.max(0, beast.hp), beast.maxHp, 'HP')}
    </div>`).join('') || '<div class="field-empty">No Beasts on the field — play a BEAST card.</div>';

  const wards = battle.wards.map((ward) => `
    <div class="ward-set" title="${escapeHtml(ward.card.name)}: ${escapeHtml(ward.card.text)}">
      <span class="ward-back">✦</span>
      <span>WARD SET</span>
      <small>${escapeHtml(ward.card.name)}</small>
    </div>`).join('') || '<div class="field-empty">No WARD set — Wards trigger on enemy actions.</div>';

  const fusions = availableFusions(battle);
  const fusionButtons = fusions.slice(0, 4).map((option) => {
    const card = cardById(option.fusionId);
    return `<button class="fusion-button" data-action="fuse" data-fusion="${option.fusionId}" data-beasts="${option.beastUids.join(',')}"
      title="${escapeHtml(card.text)}">⚭ FUSE → ${escapeHtml(card.name)} (${card.atk}/${card.hp})</button>`;
  }).join('');

  const hand = battle.hand.map((entry, index) => {
    const card = cardById(entry.id);
    const problem = cardPlayProblem(battle, index);
    return cardHtml(card, {
      upgraded: entry.upgraded,
      disabled: Boolean(problem),
      selected: index === selectedHand,
      keyHint: index + 1,
      attrs: `data-action="play-card" data-index="${index}" role="button" tabindex="0"`,
    });
  }).join('') || '<div class="field-empty">Hand empty — END TURN to draw.</div>';

  const relics = run.relics.map((id) => {
    const relic = relicById(id);
    return `<span class="relic" title="${escapeHtml(relic.name)}: ${escapeHtml(relic.text)}">${relic.icon} ${escapeHtml(relic.name)}</span>`;
  }).join('');

  const tonics = run.tonics.map((id, index) => {
    if (!id) return `<span class="tonic tonic-empty" title="Empty tonic slot">·</span>`;
    const tonic = tonicById(id);
    return `<button class="tonic" data-action="use-tonic" data-index="${index}" title="${escapeHtml(tonic.name)}: ${escapeHtml(tonic.text)}">${tonic.icon} ${escapeHtml(tonic.name)}</button>`;
  }).join('');

  const log = battle.log.slice(-7).map((line) => `<div>${escapeHtml(line)}</div>`).join('');

  return `<section class="battle-layout">
    <div class="battle-main">
      <header class="hud">
        <span class="hud-item hud-hp">♥ HP ${run.hp}/${run.maxHp}</span>
        <span class="hud-item">⛨ BLOCK ${battle.block}${battle.anchor ? ` (ANCHOR ${battle.anchor})` : ''}</span>
        <span class="hud-item">✧ GOLD ${run.gold}</span>
        <span class="hud-item">ACT ${run.act + 1} · FLOOR ${run.floor + 1} · TURN ${battle.turn}</span>
        <span class="hud-item">SEED ${escapeHtml(run.seedText)}</span>
        <span class="hud-relics">RELICS ${run.relics.length}: ${relics}</span>
      </header>
      <div class="enemy-row">${enemies}</div>
      <div class="field-row">
        <div class="field-zone"><h4>YOUR BEASTS (${battle.beasts.length}/3)</h4><div class="beast-row">${beasts}</div>
          ${fusionButtons ? `<div class="fusion-row">${fusionButtons}</div>` : ''}</div>
        <div class="field-zone ward-zone"><h4>SET WARDS (${battle.wards.length}/3)</h4><div class="ward-row">${wards}</div></div>
        <div class="battle-log" aria-label="Battle log">${log}</div>
      </div>
      ${message ? `<div class="battle-message">${escapeHtml(message)}</div>` : ''}
      <footer class="hand-zone">
        <div class="pile-counters">
          <div class="energy-orb" title="Energy">ENERGY<br><strong>${battle.energy}/${battle.maxEnergy}</strong>${battle.charge ? `<small>+${battle.charge} next</small>` : ''}</div>
          <div class="pile">DECK ${run.deck.length}</div>
          <div class="pile">DRAW PILE ${battle.drawPile.length}</div>
          <div class="pile">DISCARD PILE ${battle.discardPile.length}</div>
          <div class="pile">EXHAUST ${battle.exhaustPile.length}</div>
          <div class="tonics">TONICS ${tonics}</div>
        </div>
        <div class="hand-row"><span class="hand-label">HAND (${battle.hand.length}) — click a card or press 1–9, click an enemy to target</span>${hand}</div>
        <button class="end-turn" data-action="end-turn" ${battle.over ? 'disabled' : ''}>END TURN ⏎</button>
      </footer>
    </div>
    ${miniMapRailHtml(run)}
  </section>`;
}
