import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const packageName = 'com.silentdepth.game';
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', timeout: 60_000 }).trim();

async function eventually(check, label) {
  const deadline = Date.now() + 25_000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await delay(350);
  }
  throw new Error(label, { cause: lastError });
}

adb('install', '-r', 'quiet-depth.apk');
adb('shell', 'wm', 'size', '480x960');
adb('shell', 'wm', 'density', '320');
const cutout = 'com.android.internal.display.cutout.emulation.tall';
if (adb('shell', 'cmd', 'overlay', 'list', 'android').includes(cutout)) {
  adb('shell', 'cmd', 'overlay', 'enable', cutout);
  console.log('Display cutout emulation enabled.');
}
adb('shell', 'am', 'start', '-W', '-n', packageName + '/.MainActivity');

const pid = await eventually(() => adb('shell', 'pidof', packageName), 'App did not start');
const port = adb('forward', 'tcp:0', 'localabstract:webview_devtools_remote_' + pid);
const tab = await eventually(async () => {
  const response = await fetch('http://127.0.0.1:' + port + '/json/list');
  return (await response.json()).find(page => page.url.endsWith('/android_asset/index.html'));
}, 'Android WebView debugger unavailable');

const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let nextId = 0;
const responses = new Map();
socket.addEventListener('message', ({ data }) => {
  const reply = JSON.parse(data);
  responses.get(reply.id)?.(reply);
});

function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      responses.delete(id);
      reject(new Error('Timed out waiting for ' + method));
    }, 10_000);
    responses.set(id, reply => {
      clearTimeout(timer);
      responses.delete(id);
      if (reply.error) reject(new Error(reply.error.message));
      else resolve(reply.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression, returnByValue: true, awaitPromise: true,
  });
  if (exceptionDetails) throw new Error(result.description || exceptionDetails.text);
  return result.value;
}

try {
  await eventually(() => evaluate('window.DepthWorld && Boolean(window.AndroidEffects)'), 'Game scripts or native audio bridge missing');
  const native = await eventually(() => evaluate(`(() => {
    const bite = AndroidEffects.play('bite');
    const death = AndroidEffects.play('death');
    return bite && death;
  })()`), 'Android SoundPool did not start both recorded effects');
  assert(native);
  const muteWorks = await evaluate(`(() => {
    AndroidEffects.setMuted(true);
    const silent = !AndroidEffects.play('bite') && !AndroidEffects.play('death');
    AndroidEffects.setMuted(false);
    return silent && !AndroidEffects.play('unrecognized');
  })()`);
  assert(muteWorks);

  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    Object.defineProperty(window, 'DepthSimulation', { configurable: true, set(api) {
      const Dive = api.Dive;
      api.Dive = class extends Dive {
        constructor(announce, end) {
          super((kind, ...args) => {
            if (kind === 'bite' || kind === 'death') window.smokeCues.push(kind);
            announce(kind, ...args);
          }, end);
          window.smokeDive = this;
          window.smokeCues = [];
        }
      };
      Object.defineProperty(window, 'DepthSimulation', { value: api });
    } });
  ` });
  await send('Page.reload');
  await eventually(() => evaluate('Boolean(window.smokeDive)'), 'Reloaded game did not initialize');

  const menu = await evaluate(`(() => {
    const start = document.getElementById('start');
    const initialTop = start.getBoundingClientRect().top;
    document.getElementById('title').style.fontSize = '136px';
    document.querySelector('.cover-body p').style.fontSize = '32px';
    const rect = start.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2)?.closest('#start');
    return { width: innerWidth, height: innerHeight, initialTop, top: rect.top, bottom: rect.bottom, hit: Boolean(hit) };
  })()`);
  assert(menu.width > menu.height && menu.height <= 245, JSON.stringify(menu));
  assert.equal(menu.top, menu.initialTop);
  assert(menu.hit && menu.top >= 4 && menu.bottom <= menu.height - 4, JSON.stringify(menu));
  await evaluate("document.getElementById('start').click()");
  assert.equal(await evaluate("document.getElementById('boost-text').textContent"), '0,5 с');
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.touch-actions button'), button => button.id)"),
    ['attack', 'boost', 'knife']);
  const rays = await evaluate(`(() => {
    const { predatorTypes, width, zone } = window.DepthWorld;
    const dive = window.smokeDive;
    document.getElementById('map').click();
    const canvas = document.getElementById('map-canvas');
    const context = canvas.getContext('2d');
    const scale = canvas.width / width;
    const habitats = [[1, 'shelf', 63, 79], [2, 'storm', 97, 109]];
    const markers = habitats.map(([level, region, minDepth, maxDepth]) => {
      const ray = dive.predators.find(fish => {
        const depth = Math.round(fish.y / 18);
        return !fish.dead && predatorTypes[fish.type].electric?.level === level
          && zone(fish.x, fish.y).id === region && depth >= minDepth && depth <= maxDepth;
      });
      return ray && [...context.getImageData(Math.floor(ray.x * scale), Math.floor(ray.y * scale), 1, 1).data];
    });
    document.getElementById('close').click();
    return markers;
  })()`);
  assert.deepEqual(rays, [[139, 239, 234, 255], [139, 239, 234, 255]]);
  const shop = await evaluate(`(() => {
    const dive = window.smokeDive;
    dive.profile.xp = 430;
    document.getElementById('shop').click();
    for (const id of ['weapon', 'ammo', 'amulet']) document.querySelector('[data-buy="' + id + '"]').click();
    document.getElementById('close').click();
    return [dive.profile.xp, dive.profile.harpoons, dive.profile.amulets, document.getElementById('ammo-count').textContent];
  })()`);
  assert.deepEqual(shop, [0, 10, 1, '10']);
  const amuletAtSurface = await evaluate(`(() => {
    const button = document.getElementById('repel');
    const rect = button.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    button.click();
    return [hit?.closest('button') === button, window.smokeDive.profile.amulets,
      document.querySelector('[data-kind="locked"]')?.textContent];
  })()`);
  assert.deepEqual(amuletAtSurface, [true, 1, 'Подплыви ближе к призраку затонувшего корабля']);
  const wreck = await evaluate(`(() => {
    const dive = window.smokeDive;
    const { wreck, wreckDeck } = window.DepthWorld;
    const { x, y } = wreck.ghostHome;
    Object.assign(dive.player, { x: x - 50, y, vx: 0, vy: 0 });
    Object.assign(dive.ghost, { x, y });
    for (const predator of dive.predators) predator.dead = true;
    dive.player.angle = 0;
    dive.swingKnife(1, 0);
    dive.shoot(1, 0);
    dive.updateShots(.07);
    const ghostUnaffected = dive.profile.ghostBackAt === 0 && dive.pendingXp === 0;
    const entranceX = wreck.entry + wreck.hatchWidth / 2;
    const roof = wreck.decks[0].top;
    Object.assign(dive.player, { x: entranceX, y: roof - 25 });
    Object.assign(dive.ghost, { x: entranceX, y: roof + 65 });
    const outsideHull = !dive.insideWreck;
    document.getElementById('repel').click();
    const stock = dive.profile.amulets;
    const wait = dive.ghostWait;
    const loot = dive.treasures.filter(item => wreckDeck(item.x, item.y) && item.type >= 2).length;
    dive.now += 20_000;
    dive.updateGhost(1/60);
    return [ghostUnaffected, outsideHull, dive.profile.harpoons, stock, wait, dive.ghostWait, dive.profile.ghostBackAt, loot];
  })()`);
  assert.deepEqual(wreck, [true, true, 9, 0, 20, 0, 0, 12]);
  const pickup = await evaluate(`(() => {
    const dive = window.smokeDive;
    const treasure = dive.treasures[0];
    Object.assign(dive.player, { x: treasure.x, y: treasure.y, vx: 0, vy: 0 });
    dive.step(1/60, { x: 0, y: 0 });
    return [dive.haul.has(treasure.id), dive.pendingXp > 0, dive.profile.xp,
      Boolean(document.querySelector('[data-kind="find"]'))];
  })()`);
  assert.deepEqual(pickup, [true, true, 0, false]);
  const cues = await evaluate(`(() => {
    const dive = window.smokeDive;
    Object.assign(dive.player, { x: 382, y: 140, lives: 2, invulnerable: 0 });
    for (const fish of dive.predators) fish.dead = true;
    const fish = dive.predators[0];
    Object.assign(fish, { x: 396, y: 140, homeX: 396, homeY: 140, type: 0, dead: false });
    dive.updatePredators(1/60);
    dive.player.invulnerable = 0;
    dive.updatePredators(1/60);
    return window.smokeCues;
  })()`);
  assert.deepEqual(cues, ['bite', 'bite', 'death']);
  assert.equal(await evaluate("document.getElementById('panel-title').textContent"), 'Дайвер погиб');
  const recovery = await evaluate(`(() => {
    const clock = Date.now;
    const initialTime = clock();
    let now = initialTime;
    Date.now = () => now;
    try {
      const Dive = Object.getPrototypeOf(window.DepthSimulation.Dive);
      const dive = new Dive(() => {}, () => {});
      const { wreckDeck, predatorTypes } = window.DepthWorld;
      const treasure = dive.treasures.find(item => item.type === 4 && wreckDeck(item.x, item.y));
      const guard = dive.predators.find(fish => wreckDeck(fish.homeX, fish.homeY));
      const [exploded, defused] = dive.mines;
      const input = { x: 0, y: 0 };
      const moveTo = ({ x, y }) => Object.assign(dive.player, { x, y, invulnerable: 10 });
      moveTo(treasure);
      dive.step(1/60, input);
      guard.x -= 12;
      dive.hitPredator(guard, guard.hp, guard.x, guard.y);
      moveTo(exploded);
      dive.step(1/60, input);
      dive.profile.kits = 1;
      moveTo(defused);
      const usedKit = dive.defuseMine() && dive.profile.kits === 0;
      const status = run => [run.treasureAvailable(treasure), !run.predators[guard.id].dead,
        run.mineAvailable(exploded), run.mineAvailable(defused)];
      const hidden = status(dive);
      const pending = dive.pendingXp;
      now += 30_000;
      dive.now = now;
      const heldUntilSurfacing = dive.profile.xp === 0 && pending > 0;
      dive.bankRewards();
      now = initialTime + 179_999;
      const reloaded = new Dive(() => {}, () => {});
      const stillHidden = status(reloaded);
      now++;
      dive.now = now;
      moveTo(guard);
      dive.recoverPredators();
      const restored = dive.predators[guard.id];
      return { usedKit, hidden, stillHidden, visible: status(dive), heldUntilSurfacing,
        banked: dive.profile.xp === pending && dive.profile.haul.includes(treasure.id),
        restoredAtHome: restored.x === guard.homeX && restored.y === guard.homeY
          && restored.hp === predatorTypes[guard.type].hp };
    } finally {
      Date.now = clock;
    }
  })()`);
  assert.deepEqual(recovery, {
    usedKit: true, hidden: [false, false, false, false], stillHidden: [false, false, false, false],
    visible: [true, true, true, true], heldUntilSurfacing: true, banked: true, restoredAtHome: true,
  });
  const lifeRecovery = await evaluate(`(() => {
    const clock = Date.now;
    const start = clock();
    let now = start;
    Date.now = () => now;
    try {
      const Dive = Object.getPrototypeOf(window.DepthSimulation.Dive);
      const dive = new Dive(() => {}, () => {});
      const input = { x: 0, y: 0 };
      dive.profile.xp = 1200;
      dive.buy('life');
      const afterPurchase = [dive.player.lives, dive.value('life')];
      now = start + 119_999;
      dive.step(1/60, input);
      const beforeFirstRecovery = dive.player.lives;
      now++;
      dive.step(1/60, input);
      const firstRecovery = dive.player.lives;
      dive.damage(2, 'Test hit');
      const firstDeadline = dive.profile.nextLifeAt;
      now = start + 170_000;
      dive.step(1/60, input);
      dive.damage(1, 'Blocked hit');
      const blockedHitIgnored = dive.player.lives === 2 && dive.profile.nextLifeAt === firstDeadline;
      dive.player.invulnerable = 0;
      dive.damage(1, 'Second hit');
      now = start + 240_000;
      dive.step(1/60, input);
      dive.buy('life');
      const woundedPurchase = [dive.player.lives, dive.value('life')];
      now = start + 289_999;
      const reloadLives = () => new Dive(() => {}, () => {}).player.lives;
      const beforeResetDeadline = reloadLives();
      now++;
      const afterResetDeadline = reloadLives();
      now += 240_000;
      const offlineRecovery = reloadLives();
      now += 480_000;
      const atCap = reloadLives();
      return { afterPurchase, beforeFirstRecovery, firstRecovery, blockedHitIgnored, woundedPurchase,
        beforeResetDeadline, afterResetDeadline, offlineRecovery, atCap };
    } finally {
      Date.now = clock;
    }
  })()`);
  assert.deepEqual(lifeRecovery, {
    afterPurchase: [3, 4], beforeFirstRecovery: 3, firstRecovery: 4, blockedHitIgnored: true,
    woundedPurchase: [1, 5], beforeResetDeadline: 1, afterResetDeadline: 2, offlineRecovery: 4, atCap: 5,
  });
  const rayCombat = await evaluate(`(() => {
    const Dive = Object.getPrototypeOf(window.DepthSimulation.Dive);
    const { predatorTypes } = window.DepthWorld;
    function encounter(level, insulation) {
      const cues = [];
      const dive = new Dive(kind => cues.push(kind), () => {});
      dive.profile.levels.insulation = insulation;
      const ray = dive.predators.find(fish => predatorTypes[fish.type].electric?.level === level);
      const species = predatorTypes[ray.type];
      for (const fish of dive.predators) fish.dead = fish !== ray;
      Object.assign(ray, { x: 432, y: 140, hp: species.hp });
      Object.assign(dive.player, { x: 382, y: 140, lives: 6, invulnerable: 0 });
      return { dive, ray, species, cues };
    }
    return [1, 2, 3].map(level => {
      const { dive, ray, species, cues } = encounter(level, level);
      dive.profile.levels.weapon = 3;
      dive.profile.harpoons = 1;
      dive.shoot(1, 0);
      dive.updateShots(.07);
      const deflected = ray.hp === species.hp && !ray.dead && dive.pendingXp === 0
        && dive.profile.harpoons === 0 && dive.shots.length === 0 && cues.includes('ricochet');
      ray.charge = .01;
      dive.updateElectricAttack(ray, species, 1/60);
      const shielded = dive.player.lives === 6 && dive.shieldPulse > 0;
      for (let hit = 0; hit < species.hp; hit++) {
        dive.knifeCooldown = 0;
        dive.swingKnife(1, 0);
      }
      const killedWithKnife = ray.dead && dive.pendingXp === species.xp;

      const underlevel = encounter(level, level - 1);
      underlevel.ray.charge = .01;
      underlevel.dive.updateElectricAttack(underlevel.ray, underlevel.species, 1/60);
      const oneHeartLost = !underlevel.dive.expeditionEnded && underlevel.dive.player.lives === 5;
      const exposed = encounter(level, level - 1);
      exposed.dive.profile.levels.knife = 3;
      exposed.dive.swingKnife(1, 0);
      const repelledKnife = !exposed.dive.expeditionEnded && exposed.dive.player.lives === 5
        && exposed.ray.hp === species.hp && exposed.dive.pendingXp === 0 && exposed.cues.includes('electric');
      exposed.dive.player.invulnerable = 0;
      exposed.dive.knifeCooldown = 0;
      exposed.dive.swingKnife(1, 0);
      const cooldownRespected = exposed.dive.player.lives === 5 && exposed.ray.hp === species.hp;
      return { deflected, shielded, killedWithKnife, oneHeartLost, repelledKnife, cooldownRespected };
    });
  })()`);
  assert.deepEqual(rayCombat, Array.from({ length: 3 }, () => ({
    deflected: true, shielded: true, killedWithKnife: true, oneHeartLost: true, repelledKnife: true, cooldownRespected: true,
  })));
  console.log('Android accepted both SoundPool recordings and mute. Gameplay emitted both cues.');
  console.log('Start button is tappable in the Android WebView at', menu.width + '×' + menu.height);
  console.log('Treasure, wreck guard, exploded mine and disarmed mine recover after 180 seconds, including after reload.');
  console.log('Lives recover one at a time every 120 seconds without damage, up to the purchased cap.');
  console.log('The two accessible ray patrols appear as turquoise markers on the map.');
  console.log('The amulet button is visible at the surface and works beside the ship entrance. Treasure pickups leave no toast.');
  console.log('All three ray types deflect harpoons and require the matching suit for knife combat. An unprotected shock costs one life.');
} finally {
  socket.close();
  adb('forward', '--remove', 'tcp:' + port);
}
