// Room-chart rendering: the branching star map of rooms that ends at the
// BOSS, drawn full-size between rooms and as a mini MAP rail during battle.
import { ROOM_ICONS, nodeById, reachableNodes } from './map-generator.js';
import { escapeHtml } from './card-renderer.js';

function nodePosition(node, rows) {
  // Row 0 at the bottom, boss at the top — the road ahead is always up.
  const y = rows <= 1 ? 50 : 92 - (node.row / (rows - 1)) * 84;
  return { x: node.x * 100, y };
}

export function mapHtml(map, currentNodeId, options = {}) {
  const reachable = new Set(reachableNodes(map, currentNodeId).map((n) => n.id));
  const lines = [];
  for (const node of map.nodes) {
    const from = nodePosition(node, map.rows);
    for (const nextId of node.next) {
      const target = nodeById(map, nextId);
      if (!target) continue;
      const to = nodePosition(target, map.rows);
      const hot = node.id === currentNodeId || (!currentNodeId && node.row === 0);
      lines.push(`<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" class="map-line ${hot ? 'map-line-hot' : ''}"/>`);
    }
  }
  const nodes = map.nodes.map((node) => {
    const pos = nodePosition(node, map.rows);
    const isCurrent = node.id === currentNodeId;
    const isReachable = reachable.has(node.id) && !options.mini;
    const classes = [
      'map-node', `room-${node.type.toLowerCase()}`,
      node.visited ? 'map-visited' : '',
      isCurrent ? 'map-current' : '',
      isReachable ? 'map-reachable' : '',
    ].join(' ');
    const label = options.mini ? '' : `<span class="map-node-label">${node.type}</span>`;
    const attrs = isReachable ? `data-action="enter-room" data-node="${node.id}" role="button" tabindex="0"` : '';
    return `<div class="${classes}" style="left:${pos.x}%;top:${pos.y}%" ${attrs} title="${node.type} room">
      <span class="map-node-icon">${ROOM_ICONS[node.type]}</span>${label}
      ${isCurrent ? '<span class="map-you">YOU</span>' : ''}
    </div>`;
  }).join('');
  return `<div class="star-map ${options.mini ? 'star-map-mini' : ''}">
    <svg class="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${lines.join('')}</svg>
    ${nodes}
  </div>`;
}

export function miniMapRailHtml(run) {
  const map = run.maps[run.act];
  return `<aside class="mini-map-rail">
    <h3>MAP · ACT ${run.act + 1}</h3>
    ${mapHtml(map, run.currentNodeId, { mini: true })}
    <div class="mini-map-legend">★ BOSS at the top<br>⚔ BATTLE · ☠ ELITE<br>☾ REST · ✦ SHOP · ◆ TREASURE</div>
    <div class="mini-map-floor">FLOOR ${run.floor + 1} · SEED ${escapeHtml(run.seedText)}</div>
  </aside>`;
}
