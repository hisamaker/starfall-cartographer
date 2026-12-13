// Card and creature rendering: crisp DOM cards with cost orbs, rarity gems
// and archetype colours, plus small vector portraits drawn per creature kind.
import { ARCHETYPE_COLORS } from './card-database.js';
import { scaledAmount } from './combat-engine.js';

// The numbers printed on an upgraded card must be the numbers the engine
// will actually use: scalable effect amounts grow by the upgrade factor,
// Beast and Ascension summons gain +2 ATK / +3 HP, and everything else
// (draw counts, Anchor, on-summon effects) stays exactly as printed.
export function displayCardText(card, upgraded) {
  if (!upgraded) return card.text;
  let text = card.text;
  if (card.category === 'ASCENSION') {
    text = text.replace(`${card.atk}/${card.hp}`, `${card.atk + 2}/${card.hp + 3}`);
    return text;
  }
  if (card.category !== 'RITE' && card.category !== 'WARD') return text;
  // Walk the effect list in order, consuming the matching number in the
  // text each time, so repeated amounts (heal 6, then gain 6 Block) map
  // to the right effect instead of the first occurrence every time.
  let cursor = 0;
  for (const [kind, amount] of card.fx || []) {
    const scaled = scaledAmount(kind, amount, true);
    if (kind === 'token') {
      const printed = `${amount}/${amount + 2}`;
      const at = text.indexOf(printed, cursor);
      if (at >= 0) {
        const shown = `${scaled}/${scaled + 2}`;
        text = text.slice(0, at) + shown + text.slice(at + printed.length);
        cursor = at + shown.length;
      }
      continue;
    }
    const pattern = new RegExp(`(?<![0-9])${amount}(?![0-9])`, 'g');
    pattern.lastIndex = cursor;
    const match = pattern.exec(text);
    if (!match) continue;
    if (scaled !== amount) {
      text = text.slice(0, match.index) + scaled + text.slice(match.index + match[0].length);
      cursor = match.index + String(scaled).length;
    } else {
      cursor = match.index + match[0].length;
    }
  }
  return text;
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

const RARITY_GEM = { COMMON: '○', UNCOMMON: '◆', RARE: '★', 'NAMED STAR': '✦' };
const CATEGORY_ICON = { BEAST: '♞', RITE: '✒', WARD: '⛨', CONVERGENCE: '⚭', ASCENSION: '☀' };

export function cardHtml(card, options = {}) {
  const color = ARCHETYPE_COLORS[card.arch] || '#c9b458';
  const upgraded = options.upgraded ? '+' : '';
  const shownText = displayCardText(card, Boolean(options.upgraded));
  const atkBonus = options.upgraded && card.category !== 'CONVERGENCE' ? 2 : 0;
  const hpBonus = options.upgraded && card.category !== 'CONVERGENCE' ? 3 : 0;
  const stats = card.atk !== undefined
    ? `<div class="card-stats"><span>ATK ${card.atk + atkBonus}</span><span>HP ${card.hp + hpBonus}</span><span>MAG ${card.mag}</span></div>`
    : '';
  const materials = card.materials
    ? `<div class="card-materials">${card.materials[0] === 'NEUTRAL' ? 'ANY + ANY' : card.materials.join(' + ')}</div>`
    : '';
  const tribute = card.tribute ? `<div class="card-materials">TRIBUTE MAG ${card.tribute}+</div>` : '';
  return `
  <article class="card ${options.small ? 'card-small' : ''} ${options.disabled ? 'card-disabled' : ''} ${options.selected ? 'card-selected' : ''}"
    style="--arch:${color}" ${options.attrs || ''} title="${escapeHtml(card.name)}${upgraded} — ${escapeHtml(shownText)}">
    <header class="card-head">
      <span class="cost-orb" title="Energy cost">${card.cost}</span>
      <span class="card-name">${escapeHtml(card.name)}${upgraded}</span>
      <span class="rarity-gem" title="${card.rarity}">${RARITY_GEM[card.rarity] || '○'}</span>
    </header>
    <div class="card-art">${creatureSvg(card.arch, card.category)}<span class="card-cat">${CATEGORY_ICON[card.category] || ''} ${card.category}</span></div>
    <div class="card-type">${card.arch} · ${card.rarity}</div>
    ${materials}${tribute}
    <p class="card-text">${escapeHtml(shownText)}</p>
    ${stats}
    ${options.keyHint ? `<span class="key-hint">${options.keyHint}</span>` : ''}
  </article>`;
}

const ARCH_HUE = { NEUTRAL: 45, CINDER: 16, TIDE: 208, BLOOM: 130, VOID: 272, ORRERY: 40, MENAGERIE: 328 };

export function creatureSvg(arch, category) {
  const hue = ARCH_HUE[arch] ?? 45;
  const body = `hsl(${hue} 70% 58%)`;
  const dark = `hsl(${hue} 65% 34%)`;
  const light = `hsl(${hue} 90% 82%)`;
  if (category === 'WARD') {
    return `<svg viewBox="0 0 100 70" class="creature"><path d="M50 6 L86 20 V40 C86 56 70 64 50 68 C30 64 14 56 14 40 V20 Z" fill="${dark}" stroke="${light}" stroke-width="3"/><path d="M50 16 L50 58 M28 30 L72 30" stroke="${light}" stroke-width="3"/></svg>`;
  }
  if (category === 'RITE' || category === 'ASCENSION') {
    return `<svg viewBox="0 0 100 70" class="creature"><circle cx="50" cy="35" r="24" fill="none" stroke="${body}" stroke-width="4"/><path d="M50 12 L56 29 L74 35 L56 41 L50 58 L44 41 L26 35 L44 29 Z" fill="${light}"/><circle cx="50" cy="35" r="5" fill="${dark}"/></svg>`;
  }
  // Beast-like silhouette: ears, head, glowing eyes — varied by hue only.
  return `<svg viewBox="0 0 100 70" class="creature">
    <path d="M28 26 L20 6 L40 16 Z M72 26 L80 6 L60 16 Z" fill="${dark}"/>
    <ellipse cx="50" cy="40" rx="30" ry="24" fill="${body}"/>
    <ellipse cx="50" cy="50" rx="16" ry="11" fill="${light}" opacity="0.85"/>
    <circle cx="39" cy="36" r="4.5" fill="#14142b"/><circle cx="61" cy="36" r="4.5" fill="#14142b"/>
    <circle cx="40.5" cy="34.5" r="1.6" fill="#fff"/><circle cx="62.5" cy="34.5" r="1.6" fill="#fff"/>
    <path d="M44 52 L50 56 L56 52" stroke="#14142b" stroke-width="2.5" fill="none"/>
    <path d="M50 14 L53 21 L60 22 L55 26 L57 33 L50 29 L43 33 L45 26 L40 22 L47 21 Z" fill="${light}"/>
  </svg>`;
}

const ENEMY_HUE = {
  mite: 272, gnawer: 16, lantern: 45, sentinel: 210, scribe: 200, wraith: 280,
  revenant: 190, inquisitor: 36, spawn: 300, hollow: 260, hound: 0,
  unwritten: 240, maw: 40, admiral: 195, keeper: 20,
  'boss-chart': 265, 'boss-meridian': 205, 'boss-constellation': 320,
};

export function enemySvg(kind, boss) {
  const hue = ENEMY_HUE[kind] ?? 260;
  const body = `hsl(${hue} 62% ${boss ? 46 : 52}%)`;
  const dark = `hsl(${hue} 70% 28%)`;
  const eye = boss ? '#ffd94d' : '#ff5d5d';
  const crown = boss
    ? '<path d="M28 18 L38 4 L50 16 L62 4 L72 18 L66 26 L34 26 Z" fill="#ffd94d"/>'
    : '<path d="M26 24 L16 6 L38 16 Z M74 24 L84 6 L62 16 Z" fill="' + dark + '"/>';
  return `<svg viewBox="0 0 100 84" class="creature enemy-art">
    ${crown}
    <path d="M50 14 C74 14 86 32 84 52 C82 72 66 80 50 80 C34 80 18 72 16 52 C14 32 26 14 50 14 Z" fill="${body}"/>
    <path d="M22 62 C34 52 66 52 78 62 C72 74 28 74 22 62 Z" fill="${dark}" opacity="0.75"/>
    <circle cx="37" cy="42" r="6" fill="#10101f"/><circle cx="63" cy="42" r="6" fill="#10101f"/>
    <circle cx="37" cy="42" r="2.6" fill="${eye}"/><circle cx="63" cy="42" r="2.6" fill="${eye}"/>
    <path d="M36 64 L42 58 L48 64 L54 58 L60 64 L66 58" stroke="#fff" stroke-width="3" fill="none"/>
  </svg>`;
}

export function hpBarHtml(current, max, label) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;
  return `<div class="hp-bar" title="${label} ${current}/${max}"><div class="hp-fill" style="width:${pct}%"></div><span>${label} ${current}/${max}</span></div>`;
}
