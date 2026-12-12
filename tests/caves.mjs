import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../app/src/main/assets/world.js');
await import('../app/src/main/assets/simulation.js');
const W = window.DepthWorld;
const dive = new DepthSimulation.Dive(() => {}, () => {});
const p = dive.player;
const idle = () => dive.step(1 / 60, { x: 0, y: 0 });
const [ship, cave] = W.portals;
const tileId = ({ x, y }) => Math.floor(y / W.tile) * W.cols + Math.floor(x / W.tile);
function distances(starts) {
  const queue = starts.map(tileId);
  const dist = new Map(queue.map(id => [id, 0]));
  for (const id of queue) {
    for (const n of [id-1, id+1, id-W.cols, id+W.cols]) {
      if (dist.has(n) || Math.abs(n % W.cols - id % W.cols) > 1 || n < 0) continue;
      if (!W.fits((n % W.cols + .5) * W.tile, (Math.floor(n / W.cols) + .5) * W.tile, 11)) continue;
      queue.push(n);
      dist.set(n, dist.get(id) + W.tile);
    }
  }
  return dist;
}
const ocean = distances([{ x: W.spawn.x, y: 16 }]);
assert(ocean.has(tileId(ship)));
const reachable = distances([cave]);
assert(!reachable.has(tileId(ship)));
assert.equal(W.pockets.length, 14);
for (const room of [...W.chambers, ...W.pockets, ...dive.treasures.filter(t => t.y >= W.caveTop)]) {
  assert(reachable.has(tileId(room)));
}
const air = distances(W.pockets);
const farthest = Math.max(...[...reachable.keys()].map(id => air.get(id)));
assert(farthest * 2 < dive.value('speed') * dive.value('air'));
console.log('Reachable tiles', ocean.size, reachable.size, 'max distance to air', farthest);
Object.assign(p, ship);
idle();
assert(dive.inCaves);
idle();
assert(dive.inCaves && !dive.atSurface);
dive.pendingXp = 400;
assert(!dive.buy('kit'));
for (const pocket of W.pockets) {
  Object.assign(p, pocket, { y: pocket.y - 54, air: 5 });
  idle();
  assert(dive.breathing && p.air > 5 && dive.canResupply && !dive.atSurface);
  assert.equal(dive.profile.xp, 400);
  assert.equal(dive.pendingXp, 0);
  idle();
  assert.equal(dive.profile.xp, 400);
}
assert(dive.buy('kit') && dive.profile.kits === 1);
assert(dive.buy('air') && dive.value('air') === 36);
for (let i = 0; i < 300; i++) idle();
assert.equal(p.air, 36);
p.y += 120;
idle();
assert(!dive.canResupply && p.air < 36 && !dive.buy('kit'));
Object.assign(p, cave);
idle();
assert(!dive.inCaves && dive.insideWreck);
idle();
assert(!dive.inCaves);
