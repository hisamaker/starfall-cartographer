// The Card Atlas: every one of the 137 cards, filterable by category and
// archetype, so the depth of the pool is countable at a glance.
import { CARD_DEFINITIONS, CARD_CATEGORIES, ARCHETYPES, ARCHETYPE_BLURBS, poolSummary } from './card-database.js';
import { cardHtml, escapeHtml } from './card-renderer.js';

export function atlasHtml(filter = 'ALL') {
  const summary = poolSummary();
  const shown = CARD_DEFINITIONS.filter((card) => (
    filter === 'ALL' || card.category === filter || card.arch === filter
  ));
  const tabs = ['ALL', ...CARD_CATEGORIES, ...ARCHETYPES].map((name) => `
    <button class="tab ${filter === name ? 'tab-active' : ''}" data-action="atlas-filter" data-filter="${name}">${name}</button>
  `).join('');
  const blurb = ARCHETYPE_BLURBS[filter] ? `<p class="atlas-blurb">${escapeHtml(ARCHETYPE_BLURBS[filter])}</p>` : '';
  const counts = CARD_CATEGORIES.map((cat) => `${cat} ${summary.byCategory[cat]}`).join(' · ');
  return `<section class="atlas">
    <h2>CARD ATLAS ${summary.total}/${summary.total}</h2>
    <p class="atlas-counts">${counts} · 6 ARCHETYPES · 5 CATEGORIES</p>
    <nav class="tabs">${tabs}</nav>
    ${blurb}
    <div class="atlas-grid">${shown.map((card) => cardHtml(card, { small: true })).join('')}</div>
  </section>`;
}

