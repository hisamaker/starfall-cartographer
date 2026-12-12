// Room-chart generation: each act is a branching chart of star-rooms that
// always ends at one BOSS room. Node types decide what happens on arrival.
export const ROOM_TYPES = ['BATTLE', 'ELITE', 'REST', 'SHOP', 'EVENT', 'TREASURE', 'BOSS'];
export const ROOM_ICONS = {
  BATTLE: '⚔', ELITE: '☠', REST: '☾', SHOP: '✦', EVENT: '?', TREASURE: '◆', BOSS: '★',
};
export const ACT_NAMES = ['ACT 1 — THE FALLING CHART', 'ACT 2 — THE DROWNED MERIDIAN', 'ACT 3 — THE LAST CONSTELLATION'];
export const ROWS_PER_ACT = 8;

function roomTypeFor(rng, row, rows) {
  if (row === 0) return 'BATTLE';
  if (row === rows - 2) return rng.chance(0.6) ? 'REST' : 'SHOP';
  return rng.weightedPick([
    { value: 'BATTLE', weight: 46 },
    { value: 'ELITE', weight: 13 },
    { value: 'EVENT', weight: 15 },
    { value: 'REST', weight: 9 },
    { value: 'SHOP', weight: 9 },
    { value: 'TREASURE', weight: 8 },
  ]);
}

export function generateActMap(rng, actIndex) {
  const rows = ROWS_PER_ACT;
  const nodes = [];
  let serial = 0;
  for (let row = 0; row < rows; row++) {
    const count = row === rows - 1 ? 1 : rng.nextInt(2, 4);
    const rowNodes = [];
    for (let col = 0; col < count; col++) {
      const type = row === rows - 1 ? 'BOSS' : roomTypeFor(rng, row, rows);
      const node = {
        id: `a${actIndex}-r${row}-c${col}-${serial++}`,
        act: actIndex,
        row,
        col,
        // Horizontal position as a fraction, spread evenly with jitter.
        x: count === 1 ? 0.5 : 0.12 + (0.76 * col) / (count - 1) + rng.nextInt(-3, 3) / 100,
        type,
        next: [],
        visited: false,
      };
      rowNodes.push(node);
      nodes.push(node);
    }
    if (row > 0) {
      const prevRow = nodes.filter((n) => n.row === row - 1);
      // Every room above must be reachable, and every room below must lead on.
      for (const target of rowNodes) {
        const sorted = prevRow.slice().sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x));
        const links = rng.chance(0.45) && sorted.length > 1 ? 2 : 1;
        for (let i = 0; i < links; i++) {
          if (!sorted[i].next.includes(target.id)) sorted[i].next.push(target.id);
        }
      }
      for (const source of prevRow) {
        if (source.next.length === 0) {
          const nearest = rowNodes.slice().sort((a, b) => Math.abs(a.x - source.x) - Math.abs(b.x - source.x))[0];
          source.next.push(nearest.id);
        }
      }
    }
  }
  return { act: actIndex, name: ACT_NAMES[actIndex] || `ACT ${actIndex + 1}`, rows, nodes };
}

export function generateRunMaps(rng) {
  return [0, 1, 2].map((act) => generateActMap(rng.fork(`act-${act}`), act));
}

export function nodeById(map, id) {
  return map.nodes.find((n) => n.id === id) || null;
}

export function reachableNodes(map, currentId) {
  if (!currentId) return map.nodes.filter((n) => n.row === 0);
  const current = nodeById(map, currentId);
  if (!current) return [];
  return current.next.map((id) => nodeById(map, id)).filter(Boolean);
}

export function bossNode(map) {
  return map.nodes.find((n) => n.type === 'BOSS') || null;
}

export function mapIsSolvable(map) {
  // Breadth-first walk from every entry room; the boss must be reachable and
  // no room may be a dead end before the boss row.
  const seen = new Set();
  const queue = map.nodes.filter((n) => n.row === 0).map((n) => n.id);
  while (queue.length) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    const node = nodeById(map, id);
    if (node) for (const nxt of node.next) queue.push(nxt);
  }
  const boss = bossNode(map);
  if (!boss || !seen.has(boss.id)) return false;
  return map.nodes.every((n) => n.type === 'BOSS' || n.next.length > 0);
}
