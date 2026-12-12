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
assert.equal(W.pockets.length, 3);
for (const room of [...W.chambers, ...W.pockets, ...dive.treasures.filter(t => t.y >= W.caveTop)]) {
  assert(reachable.has(tileId(room)));
}
const air = distances(W.pockets);
const farthest = Math.max(...[...reachable.keys()].map(id => air.get(id)));
const maxValue = id => window.DepthSimulation.upgrades.find(item => item.id === id).values.at(-1);
assert(farthest * 2 < maxValue("speed") * maxValue("air"));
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

// Short routes in cave-local coordinates. Time only the part outside air,
// using the actual acceleration, collision checks and 60 Hz game timestep.
const routes = [
  [[565,3013],[787,2963],[909,2963],[1523,2989],[1645,2989],[2957,2669],
    [3059,2259],[3469,2061],[3763,1427],[3859,1395],[4013,1395],[4345,1415]],
  [[8645,405],[8653,403],[8653,461],[8083,595],[8013,973],[7885,1197],[7853,1229],
    [7725,1325],[7501,1357],[6483,1427],[5805,1485],[5587,1485],[4615,1415]],
];
function swim(path) {
  const run = new DepthSimulation.Dive(() => {}, () => {});
  run.profile.levels.speed = window.DepthSimulation.upgrades.find(item => item.id === 'speed').values.length - 1;
  const player = run.player;
  Object.assign(player, { x: path[0][0], y: W.caveTop + path[0][1] });
  assert(W.inPocket(player.x, player.y));
  let start = 0;
  let next = 1;
  for (let frame = 1; frame <= 20 * 60; frame++) {
    const dx = path[next][0] - player.x;
    const dy = W.caveTop + path[next][1] - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < 8 && next < path.length - 1) next++;
    run.step(1 / 60, { x: dx / distance, y: dy / distance, boost: false });
    if (!start && !run.breathing) start = frame;
    if (start && run.breathing) {
      const [x, y] = path.at(-1);
      assert(Math.hypot(player.x - x, player.y - W.caveTop - y) < 270);
      return (frame - start) / 60;
    }
  }
  assert.fail('Did not reach the next pocket');
}
for (const route of routes) {
  for (const path of [route, [...route].reverse()]) {
    const seconds = swim(path);
    console.log('Pocket to pocket without boost:', seconds.toFixed(2), 's');
    assert(Math.abs(seconds - 15) < .25);
  }
}

// All patrols are accessible and cannot chase the player into a refuge.
const guards = dive.predators.filter(fish => fish.homeY >= W.caveTop);
assert.equal(guards.length, 20);
assert.deepEqual(new Set(guards.map(fish => fish.type)), new Set([0, 1, 2, 3]));
for (const guard of guards) {
  const info = W.predatorTypes[guard.type];
  assert(!guard.dead && reachable.has(tileId(guard)) && W.fits(guard.x, guard.y, 17));
  for (const refuge of [cave, ...W.pockets]) {
    assert(Math.hypot(guard.homeX - refuge.x, guard.homeY - refuge.y) > info.range * 1.7 + 136);
  }
  const encounter = new DepthSimulation.Dive(() => {}, () => {});
  const enemy = encounter.predators[guard.id];
  const diver = encounter.player;
  Object.assign(diver, { x: enemy.x + 90, y: enemy.y });
  const lives = diver.lives;
  for (let i = 0; i < 60 && diver.lives === lives; i++) encounter.updatePredators(1 / 60);
  assert(enemy.chasing && diver.lives === lives - info.damage);
  encounter.hitPredator(enemy, info.hp, enemy.x, enemy.y);
  assert(enemy.dead && encounter.pendingXp === info.xp);
  Object.assign(diver, W.pockets[0]);
  encounter.step(1 / 60, { x: 0, y: 0 });
  assert.equal(encounter.profile.xp, info.xp);
  encounter.now += 180001;
  encounter.recoverPredators();
  assert(!encounter.predators[guard.id].dead);
}
console.log('Cave patrols checked:', guards.length);
