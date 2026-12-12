(() => {
  'use strict';

  const W = window.DepthWorld;
  const storageKey = 'quiet-depth-profile-v1';
  const knifeReaches = [56, 61, 67, 73];
  const knifeArc = .91;
  const knifeDuration = .20;
  const mineKitReach = 85;
  const amuletReach = 175;
  const ghostReturnDelay = 20_000;
  const breathDuration = .82;
  const shieldDuration = .68;
  const recoveryDelay = 180_000;
  const lifeRecoveryDelay = 120_000;
  const upgrades = [
    { id: 'air', icon: 'air', name: 'Запас воздуха', costs: [85, 175, 315], values: [28, 36, 46, 58], copy: 'Больше времени на глубине.' },
    { id: 'speed', icon: 'bolt', name: 'Скорость', costs: [100, 215, 340], values: [218, 248, 279, 313], copy: 'Быстрее гребок и рывок.' },
    { id: 'life', icon: 'heart', name: 'Запас жизней', costs: [135, 275, 420], values: [3, 4, 5, 6] },
    { id: 'weapon', icon: 'spear', name: 'Гарпуномёт', costs: [130, 280, 440], values: [0, 1, 2, 3], copy: 'Больше урона на расстоянии. Гарпуны продаются отдельно. Электроскаты отбивают выстрелы.' },
    { id: 'knife', icon: 'knife', name: 'Нож', firstLevel: 1, costs: [95, 215, 350], values: [1, 1.5, 2, 3], reaches: knifeReaches },
    { id: 'insulation', icon: 'shield', name: 'Электрозащита', costs: [150, 270, 420], values: [0, 1, 2, 3], copy: 'Костюм защищает от разрядов скатов.' },
    { id: 'boostDuration', icon: 'bolt', name: 'Длительность рывка', firstLevel: 1, costs: [95, 190, 325], values: [.5, 1, 1.5, 2], copy: 'Запас' },
    { id: 'boostRecovery', icon: 'air', name: 'Восстановление рывка', firstLevel: 1, costs: [100, 200, 335], values: [10, 8, 6.5, 5], copy: 'Полная зарядка' },
  ];
  const consumables = [
    { id: 'ammo', stock: 'harpoons', icon: 'spear', name: 'Гарпуны · 10 шт.', cost: 100, amount: 10, copy: 'Один гарпун на выстрел.' },
    { id: 'kit', stock: 'kits', icon: 'kit', name: 'Набор для мин', cost: 100, amount: 1, copy: 'Обезвреживает одну мину.' },
    { id: 'amulet', stock: 'amulets', icon: 'amulet', name: 'Амулет', cost: 200, amount: 1, copy: 'Отгоняет призрака корабля на 20 с.' },
  ];

  function savedIds(values, sites) {
    return Array.isArray(values) ? [...new Set(values.filter(id => Number.isInteger(id) && sites[id]))] : [];
  }

  function activeRecovery(sites, saved, time) {
    return Object.fromEntries(sites.flatMap((_, id) => {
      const deadline = saved?.[id];
      return Number.isFinite(deadline) && deadline > time ? [[id, deadline]] : [];
    }));
  }

  function expeditionFrom(saved = {}) {
    const savedSeed = saved.worldSeed ?? saved.patrolSeed;
    const worldSeed = Number.isSafeInteger(savedSeed) ? savedSeed >>> 0 : Math.floor(Math.random() * 2 ** 32);
    const layout = W.generateLayout(worldSeed);
    const levels = {};
    for (const item of upgrades) {
      const value = Number(saved.levels && saved.levels[item.id]) || 0;
      levels[item.id] = W.clamp(Math.floor(value), 0, item.costs.length);
    }
    const sameLayout = saved.layoutVersion === W.layoutVersion && Number.isSafeInteger(saved.worldSeed);
    const haul = sameLayout ? savedIds(saved.haul, layout.treasures) : [];
    const time = Date.now();
    const maxLives = upgrades.find(item => item.id === 'life').values[levels.life];
    const lives = Number.isSafeInteger(saved.lives) ? W.clamp(saved.lives, 1, maxLives) : maxLives;
    const nextLifeAt = Number.isFinite(saved.nextLifeAt) && saved.nextLifeAt > 0
      ? saved.nextLifeAt : time + lifeRecoveryDelay;
    const profile = {
      xp: Math.max(0, Math.floor(Number(saved.xp) || 0)),
      levels,
      lives,
      nextLifeAt: lives < maxLives ? nextLifeAt : 0,
      haul,
      treasureRecovery: sameLayout ? activeRecovery(layout.treasures, saved.treasureRecovery, time) : {},
      predatorRecovery: sameLayout ? activeRecovery(layout.predators, saved.predatorRecovery, time) : {},
      mineRecovery: activeRecovery(W.mineSites, saved.mineRecovery, time),
      ghostBackAt: Number.isFinite(saved.ghostBackAt) && saved.ghostBackAt > time ? saved.ghostBackAt : 0,
      layoutVersion: W.layoutVersion,
      worldSeed,
      controlMode: saved.controlMode === 'tilt' ? 'tilt' : 'stick',
      bestDepth: Math.max(0, Math.floor(Number(saved.bestDepth) || 0)),
      foundZones: Array.isArray(saved.foundZones) ? saved.foundZones.filter(id => [...W.zones, W.caveZone].some(zone => zone.id === id)) : [],
      muted: saved.muted === true,
    };
    for (const { stock } of consumables) {
      profile[stock] = Number.isSafeInteger(saved[stock]) && saved[stock] >= 0 ? saved[stock] : 0;
    }
    return { profile, layout };
  }

  function load() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { saved = null; }
    return expeditionFrom(saved && typeof saved === 'object' ? saved : {});
  }

  function createPredator({ x, y, type }, id, dead = false) {
    return {
      id, x, y, homeX: x, homeY: y, type, hp: W.predatorTypes[type].hp,
      dead, face: id % 2 ? 1 : -1, chasing: false, stagger: 0, phase: id * 2.399,
      strokeDistance: W.seed(id + 18) * 58, charge: 0, discharge: 0, zapCooldown: 0,
    };
  }

  class Dive {
    constructor(announce, end) {
      Object.assign(this, load());
      this.announce = announce;
      this.end = end;
      this.resetExpedition();
    }

    save() {
      try { localStorage.setItem(storageKey, JSON.stringify(this.profile)); } catch { /* storage may be unavailable */ }
    }

    value(id) {
      return upgrades.find(item => item.id === id).values[this.profile.levels[id]];
    }

    get inCaves() { return this.player.y >= W.caveTop; }
    get canResupply() { return this.atSurface || this.breathing; }
    get atSurface() { return this.player.y <= 2; }
    get meters() { return Math.max(0, Math.round(this.player.y / 18)); }
    get treasures() { return this.layout.treasures; }
    get knifeReach() { return knifeReaches[this.profile.levels.knife]; }
    get ghostWait() { return Math.max(0, Math.ceil((this.profile.ghostBackAt - this.now) / 1000)); }
    get insideWreck() { return Boolean(W.wreckDeck(this.player.x, this.player.y)); }
    get ghostWithinReach() {
      return !this.ghostWait
        && Math.hypot(this.ghost.x - this.player.x, this.ghost.y - this.player.y) <= amuletReach;
    }

    resetExpedition() {
      this.now = Date.now();
      this.expeditionEnded = false;
      this.player = {
        x: W.spawn.x, y: W.spawn.y, vx: 0, vy: 0, angle: .18, face: 1,
        lives: this.profile.lives, air: this.value('air'), boostCharge: this.value('boostDuration'), invulnerable: 0,
      };
      this.recoverLives(this.now);
      this.haul = new Set();
      this.pendingXp = 0;
      this.effects = [];
      this.shots = [];
      this.cooldown = 0;
      this.knifeCooldown = 0;
      this.knifeSlash = null;
      this.strokeDistance = 0;
      this.breathTime = 0;
      this.impact = 0;
      this.shieldPulse = 0;
      this.portalLocked = false;
      this.breathing = false;
      this.airNotice = false;
      this.sprint = false;
      this.boostDepleted = false;
      this.phase = 0;
      this.activeZone = W.zone(this.player.x, this.player.y);
      this.ghost = { ...W.wreck.ghostHome, face: -1 };
      this.mines = W.mineSites.map(([x, y], id) => ({ x, y, id, fuse: 0 }));
      this.predators = this.layout.predators.map((site, id) =>
        createPredator(site, id, !site.active || this.profile.predatorRecovery[id] > this.now));
    }

    respawn() {
      if (this.player.lives === 0) this.resetExpedition();
    }

    recoverLives(time) {
      const deadline = this.profile.nextLifeAt;
      if (!deadline || time < deadline) return;
      const maxLives = this.value('life');
      const due = 1 + Math.floor((time - deadline) / lifeRecoveryDelay);
      this.player.lives = Math.min(maxLives, this.player.lives + due);
      this.profile.lives = this.player.lives;
      this.profile.nextLifeAt = this.player.lives < maxLives ? deadline + due * lifeRecoveryDelay : 0;
      this.save();
    }

    updateBoost(dt, requested) {
      const p = this.player;
      const capacity = this.value('boostDuration');
      const recovery = this.value('boostRecovery');
      const used = requested && !this.boostDepleted ? Math.min(dt, p.boostCharge) : 0;
      if (used > 0) {
        p.boostCharge -= used;
        if (p.boostCharge < 1e-8) {
          p.boostCharge = 0;
          this.boostDepleted = true;
        }
      } else {
        p.boostCharge = Math.min(capacity, p.boostCharge + dt * capacity / recovery);
        if (capacity - p.boostCharge < 1e-8) {
          p.boostCharge = capacity;
          this.boostDepleted = false;
        }
      }
      this.sprint = used > 0;
      return this.sprint ? used / dt : 0;
    }

    treasureAvailable(item) {
      return (this.profile.treasureRecovery[item.id] ?? 0) <= this.now;
    }

    mineAvailable(mine) {
      return (this.profile.mineRecovery[mine.id] ?? 0) <= this.now;
    }

    deactivateMine(mine) {
      mine.fuse = 0;
      this.profile.mineRecovery[mine.id] = this.now + recoveryDelay;
      this.save();
    }

    recoverPredators() {
      for (const predator of this.predators) {
        const id = predator.id;
        if (predator.dead && this.profile.predatorRecovery[id] <= this.now) {
          const site = this.layout.predators[id];
          this.predators[id] = createPredator(site, id, !site.active);
          delete this.profile.predatorRecovery[id];
        }
      }
    }

    canBuyConsumable(item) {
      return this.canResupply && this.profile.xp >= item.cost;
    }

    repelGhost() {
      if (!this.ghostWithinReach || !this.profile.amulets) {
        const message = this.ghostWait ? 'Призрак вернётся через ' + this.ghostWait + ' с'
          : !this.profile.amulets ? 'Купи амулет в магазине' : 'Подплыви ближе к призраку затонувшего корабля';
        this.announce('locked', message);
        return false;
      }
      this.profile.amulets--;
      this.profile.ghostBackAt = this.now + ghostReturnDelay;
      this.save();
      this.spark(this.ghost.x, this.ghost.y, '#b5f5e8', 30, 175);
      this.announce('defuse', 'Призрак отступил на 20 с');
      return true;
    }

    nearbyMine() {
      if (this.atSurface) return undefined;
      const p = this.player;
      let nearest = mineKitReach;
      let target;
      for (const mine of this.mines) {
        if (!this.mineAvailable(mine)) continue;
        const distance = Math.hypot(p.x - mine.x, p.y - mine.y);
        if (distance > nearest || !W.lineClear(p.x, p.y, mine.x, mine.y)) continue;
        nearest = distance;
        target = mine;
      }
      return target;
    }

    defuseMine() {
      if (this.atSurface) return false;
      const mine = this.nearbyMine();
      if (!mine || this.profile.kits === 0) {
        this.announce('locked', mine ? 'Купи набор на поверхности' : 'Подплыви ближе к мине');
        return false;
      }
      this.profile.kits--;
      this.deactivateMine(mine);
      this.spark(mine.x, mine.y, '#c4efb1', 18, 74);
      this.announce('defuse', 'Мина обезврежена');
      return true;
    }

    upgradeOffer(item) {
      const level = this.profile.levels[item.id];
      const cost = item.costs[level];
      const canBuy = cost !== undefined && this.canResupply && this.profile.xp >= cost;
      return { level, cost, canBuy };
    }

    buy(id) {
      const supply = consumables.find(item => item.id === id);
      if (supply) {
        if (!this.canBuyConsumable(supply)) return false;
        this.profile.xp -= supply.cost;
        this.profile[supply.stock] += supply.amount;
        this.save();
        this.announce('upgrade', supply.name + ' · в запасе ' + this.profile[supply.stock]);
        return true;
      }
      const item = upgrades.find(candidate => candidate.id === id);
      if (!item) return false;
      const { level, cost, canBuy } = this.upgradeOffer(item);
      if (!canBuy) return false;
      if (id === 'life') {
        const time = Date.now();
        this.recoverLives(time);
        if (!this.profile.nextLifeAt) this.profile.nextLifeAt = time + lifeRecoveryDelay;
      }
      this.profile.levels[id] = level + 1;
      this.profile.xp -= cost;
      if (id === 'air') this.player.air += item.values[level + 1] - item.values[level];
      if (id === 'boostDuration') this.player.boostCharge *= item.values[level + 1] / item.values[level];
      this.save();
      this.announce('upgrade', item.name + ' · уровень ' + (level + 1 + (item.firstLevel || 0)));
      return true;
    }

    spark(x, y, color, count = 12, speed = 110) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const force = speed * (.3 + Math.random() * .7);
        const ttl = .3 + Math.random() * .7;
        this.effects.push({ x, y, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force,
          color, ttl, maxTtl: ttl, size: 1.3 + Math.random() * 3 });
      }
    }

    finish(cause) {
      if (this.expeditionEnded) return;
      const { xp, bestDepth, muted, controlMode } = this.profile;
      const lost = xp + this.pendingXp;
      this.player.lives = 0;
      this.player.air = 0;
      this.player.boostCharge = 0;
      this.shieldPulse = 0;
      this.sprint = false;
      this.expeditionEnded = true;
      Object.assign(this, expeditionFrom({ bestDepth, muted, controlMode }));
      this.haul.clear();
      this.pendingXp = 0;
      this.save();
      this.announce('death');
      this.end({ cause, lost });
    }

    damage(amount, source, cue = 'damage') {
      const p = this.player;
      if (this.expeditionEnded || p.invulnerable > 0 || amount <= 0) return;
      p.lives = Math.max(0, p.lives - amount);
      p.invulnerable = 1.35;
      this.impact = .65;
      this.announce(cue, source);
      if (p.lives === 0) {
        this.finish(source);
        return;
      }
      this.profile.lives = p.lives;
      this.profile.nextLifeAt = this.now + lifeRecoveryDelay;
      this.save();
    }

    move(body, dx, dy, radius) {
      if (W.fits(body.x + dx, body.y, radius)) body.x += dx;
      else if ('vx' in body) body.vx = 0;
      if (W.fits(body.x, body.y + dy, radius)) body.y += dy;
      else if ('vy' in body) body.vy = 0;
    }

    aim(x, y) {
      return Math.hypot(x, y) > .15 ? Math.atan2(y, x) : this.player.angle;
    }

    shoot(x, y) {
      if (this.atSurface || this.cooldown > 0) return;
      const weapon = this.value('weapon');
      if (!weapon || !this.profile.harpoons) {
        this.announce('locked', weapon ? 'Гарпуны закончились. Купи комплект на поверхности'
          : 'Купи гарпуномёт на поверхности');
        this.cooldown = .75;
        return;
      }
      const p = this.player;
      const angle = this.aim(x, y);
      this.shots.push({ x: p.x + Math.cos(angle) * 12, y: p.y + Math.sin(angle) * 12,
        angle, ttl: .45 + weapon * .08, damage: weapon });
      this.profile.harpoons--;
      this.save();
      this.cooldown = .76 - weapon * .1;
      this.announce('shot');
    }

    swingKnife(x, y) {
      if (this.atSurface || this.knifeCooldown > 0) return;
      const p = this.player;
      const angle = this.aim(x, y);
      this.knifeCooldown = .46;
      const reach = this.knifeReach;
      this.knifeSlash = { angle, reach, remaining: knifeDuration };
      this.announce('knife');

      const aimX = Math.cos(angle);
      const aimY = Math.sin(angle);
      const arcCos = Math.cos(knifeArc);
      let target;
      let nearest = Infinity;
      for (const predator of this.predators) {
        if (predator.dead) continue;
        const dx = predator.x - p.x;
        const dy = predator.y - p.y;
        const range = Math.hypot(dx, dy);
        if (range >= nearest || range > reach + W.predatorTypes[predator.type].size * .55
          || dx * aimX + dy * aimY < range * arcCos
          || !W.lineClear(p.x, p.y, predator.x, predator.y)) continue;
        target = predator;
        nearest = range;
      }
      if (!target) return;
      const info = W.predatorTypes[target.type];
      if (info.electric && this.value('insulation') < info.electric.level) {
        if (target.zapCooldown === 0) this.dischargeRay(target, info, true);
        return;
      }
      this.hitPredator(target, this.value('knife'), target.x, target.y);
    }

    hitPredator(predator, amount, x, y) {
      predator.hp -= amount;
      predator.stagger = .22;
      this.spark(x, y, '#f6bf88', 9);
      if (predator.hp > 0) return;
      const info = W.predatorTypes[predator.type];
      predator.dead = true;
      this.profile.predatorRecovery[predator.id] = this.now + recoveryDelay;
      this.pendingXp += info.xp;
      this.save();
      this.announce('kill', info.name + ' · ' + info.xp + ' ОП к зачислению');
    }

    bankRewards() {
      this.shots = [];
      this.knifeSlash = null;
      const treasureCount = this.profile.haul.length;
      if (this.pendingXp > 0) {
        this.profile.xp += this.pendingXp;
        for (const id of this.haul) {
          if (!this.profile.haul.includes(id)) this.profile.haul.push(id);
        }
        this.announce('bank', '+' + this.pendingXp + ' ОП зачислено');
        this.spark(this.player.x, this.player.y, '#dcfc93', 22);
        this.haul.clear();
        this.pendingXp = 0;
        if (treasureCount < this.treasures.length && this.profile.haul.length === this.treasures.length) {
          this.announce('milestone', 'Все сокровища найдены!');
        }
      }
      this.save();
    }

    checkPortal() {
      const p = this.player;
      const side = this.inCaves ? 1 : 0;
      const gate = W.portals[side];
      const distance = Math.hypot(p.x - gate.x, p.y - gate.y);
      if (distance > 72) this.portalLocked = false;
      if (this.portalLocked || distance > 36) return false;
      this.portalLocked = true;
      Object.assign(p, W.portals[1 - side], { vx: 0, vy: 0 });
      p.invulnerable = Math.max(1.5, p.invulnerable);
      this.strokeDistance = 0;
      this.spark(p.x, p.y, '#cfacff', 24, 145);
      this.announce('zone', this.inCaves ? 'Воздух ↑ · ищи голубые купола' : 'Нижняя палуба');
      return true;
    }

    step(dt, controls) {
      if (this.expeditionEnded) return;
      this.now = Date.now();
      this.recoverLives(this.now);
      this.phase += dt;
      const p = this.player;
      const { x, y, boost, attack, knife } = controls;
      const norm = Math.max(1, Math.hypot(x, y));
      const ux = x / norm;
      let uy = y / norm;
      const underwater = !this.atSurface;
      if (!underwater && uy > .25) {
        if (this.breathTime === 0) this.announce('inhale');
        this.breathTime += dt;
        if (this.breathTime < breathDuration) {
          uy = 0;
          p.vy = Math.min(0, p.vy);
        }
      } else if (this.breathTime > 0) {
        if (!underwater) this.announce('breath-cancel');
        this.breathTime = 0;
      }
      const steering = Math.hypot(ux, uy);
      const boostFraction = this.updateBoost(dt, underwater && boost && steering > .1);
      const speed = this.value('speed') * (1 + .86 * boostFraction);
      p.invulnerable = Math.max(0, p.invulnerable - dt);
      this.impact = Math.max(0, this.impact - dt);
      this.shieldPulse = Math.max(0, this.shieldPulse - dt);
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.knifeCooldown = Math.max(0, this.knifeCooldown - dt);
      if (this.knifeSlash) {
        this.knifeSlash.remaining -= dt;
        if (this.knifeSlash.remaining <= 0) this.knifeSlash = null;
      }

      const blend = 1 - Math.exp(-dt * (steering > .05 ? 8 : 6));
      p.vx = W.mix(p.vx, ux * speed, blend);
      p.vy = W.mix(p.vy, uy * speed, blend);
      if (steering > .13) {
        const target = Math.atan2(uy, ux);
        const delta = Math.atan2(Math.sin(target - p.angle), Math.cos(target - p.angle));
        p.angle += delta * Math.min(1, dt * 13);
      }
      if (Math.abs(ux) > .12) p.face = Math.sign(ux);

      const oldX = p.x;
      const oldY = p.y;
      this.move(p, p.vx * dt, p.vy * dt, 11);
      p.y = Math.max(-13, p.y);
      if (p.y === -13 && p.vy < 0) p.vy = 0;
      const teleported = this.checkPortal();
      const wasBreathing = this.breathing;
      this.breathing = W.inPocket(p.x, p.y);
      if (this.canResupply) {
        if (this.breathing && !wasBreathing) {
          this.announce('inhale', 'Воздушный карман');
          this.bankRewards();
        }
        if (this.atSurface && underwater) {
          this.announce('surface');
          this.spark(p.x, 0, '#b6eee4', 16, 87);
          this.bankRewards();
        }
        p.air = Math.min(this.value('air'), p.air + 7.4 * dt);
        this.airNotice = false;
      } else {
        if (!underwater) {
          this.announce('dive-in');
          this.spark(p.x, 1, '#b6eee4', 19, 95);
          this.strokeDistance = 0;
        }
        p.air = Math.max(0, p.air - (1 + .61 * boostFraction) * dt);
        this.profile.bestDepth = Math.max(this.meters, this.profile.bestDepth);
        if (p.air === 0) {
          this.finish('Кислород закончился');
          return;
        }
        if (p.air < 7 && !this.airNotice) {
          this.airNotice = true;
          this.announce('warning', this.inCaves ? 'Мало воздуха · ищи голубой купол' : 'Мало воздуха · всплывай');
        }
        if (this.sprint && Math.random() < 20 * dt) {
          this.spark(p.x - Math.cos(p.angle) * 19, p.y - Math.sin(p.angle) * 19, '#a0edea', 1, 26);
        }
        if (!teleported) this.strokeDistance += Math.hypot(p.x - oldX, p.y - oldY);
        if (this.strokeDistance >= (this.sprint ? 102 : 124)) {
          this.strokeDistance = 0;
          this.announce(this.sprint ? 'boost-swim' : 'swim');
        }
      }

      const zone = W.zone(p.x, p.y);
      if (zone !== this.activeZone) {
        this.activeZone = zone;
        if (!this.profile.foundZones.includes(zone.id)) {
          this.profile.foundZones.push(zone.id);
          this.announce('zone', zone.name);
          this.save();
        }
      }

      if (!this.atSurface) {
        for (const item of this.treasures) {
          if (Math.hypot(item.x - p.x, item.y - p.y) > 27 || !this.treasureAvailable(item)
            || !W.lineClear(p.x, p.y, item.x, item.y)) continue;
          const info = W.treasureTypes[item.type];
          this.haul.add(item.id);
          this.profile.treasureRecovery[item.id] = this.now + recoveryDelay;
          this.pendingXp += info.xp;
          this.save();
          this.spark(item.x, item.y, info.color, 15);
          this.announce('find');
        }
      }

      for (const mine of this.mines) {
        if (!this.mineAvailable(mine)) continue;
        const distance = Math.hypot(mine.x - p.x, mine.y - p.y);
        mine.fuse = distance < 91 ? mine.fuse + dt : 0;
        if (distance < 31 && W.lineClear(mine.x, mine.y, p.x, p.y)) {
          this.deactivateMine(mine);
          this.spark(mine.x, mine.y, '#fcb17b', 36, 220);
          this.announce('mine');
          this.damage(2, 'Взрыв мины', 'mine-hit');
          if (!p.lives) return;
        }
      }
      this.recoverPredators();
      if (attack) this.shoot(ux, uy);
      if (knife) this.swingKnife(ux, uy);
      if (!p.lives) return;
      this.updateGhost(dt);
      if (!p.lives) return;
      this.updatePredators(dt);
      if (!p.lives) return;
      this.updateShots(dt);

      for (const effect of this.effects) {
        effect.ttl -= dt;
        effect.x += effect.vx * dt;
        effect.y += effect.vy * dt;
        effect.vx *= 1 - dt * 2;
        effect.vy = effect.vy * (1 - dt) - 16 * dt;
      }
      this.effects = this.effects.filter(effect => effect.ttl > 0);
    }

    updateGhost(dt) {
      if (this.ghostWait) return;
      const ghost = this.ghost;
      const home = W.wreck.ghostHome;
      if (this.profile.ghostBackAt) {
        this.profile.ghostBackAt = 0;
        Object.assign(ghost, home);
        this.save();
        if (this.insideWreck) this.announce('warning', 'Призрак вернулся');
      }
      const p = this.player;
      const chasing = this.insideWreck && Math.hypot(p.x - ghost.x, p.y - ghost.y) < 370;
      const targetX = chasing ? p.x : home.x + Math.sin(this.phase * .36) * 255;
      const targetY = chasing ? p.y : home.y + Math.sin(this.phase * .79) * 182;
      const dx = targetX - ghost.x;
      const dy = targetY - ghost.y;
      const distance = Math.hypot(dx, dy);
      const travel = Math.min(distance, dt * (chasing ? 169 : 126));
      if (distance > 0) {
        ghost.x += dx / distance * travel;
        ghost.y += dy / distance * travel;
      }
      if (Math.abs(dx) > 2) ghost.face = dx > 0 ? 1 : -1;
      if (chasing && Math.hypot(p.x - ghost.x, p.y - ghost.y) < 37) this.damage(1, 'Прикосновение призрака');
    }

    dischargeRay(predator, info, reachesDiver) {
      predator.charge = 0;
      predator.discharge = .38;
      predator.zapCooldown = 2.45;
      this.spark(predator.x, predator.y, '#b2e7ff', 20, 150);
      this.announce('electric');
      if (!reachesDiver) return;
      if (this.value('insulation') >= info.electric.level) {
        this.shieldPulse = shieldDuration;
        this.announce('shield', 'Костюм поглотил разряд');
      } else {
        this.damage(1, info.name + ' · разряд. Нужна электрозащита ' + info.electric.level + ' ур.', 'electric-hit');
      }
    }

    updateElectricAttack(predator, info, dt) {
      const p = this.player;
      const electric = info.electric;
      const inRange = !this.atSurface && Math.hypot(p.x - predator.x, p.y - predator.y) <= electric.radius
        && W.lineClear(predator.x, predator.y, p.x, p.y);
      predator.discharge = Math.max(0, predator.discharge - dt);
      predator.zapCooldown = Math.max(0, predator.zapCooldown - dt);
      if (predator.charge > 0) {
        predator.charge -= dt;
        if (predator.charge <= 0) this.dischargeRay(predator, info, inRange);
      } else if (predator.chasing && inRange && predator.zapCooldown === 0) {
        predator.charge = .65;
        this.announce('electric-charge');
      }
    }

    updatePredators(dt) {
      const p = this.player;
      for (const predator of this.predators) {
        if (predator.dead || Math.abs(p.x - predator.x) > 720 || Math.abs(p.y - predator.y) > 660) continue;
        const info = W.predatorTypes[predator.type];
        const range = Math.hypot(p.x - predator.x, p.y - predator.y);
        predator.chasing = !this.atSurface && range < info.range && W.lineClear(predator.x, predator.y, p.x, p.y)
          && Math.hypot(p.x - predator.homeX, p.y - predator.homeY) < info.range * (info.electric ? 1.12 : 1.7);
        predator.stagger = Math.max(0, predator.stagger - dt);
        const targetX = predator.chasing ? p.x : predator.homeX + Math.sin(this.phase * .73 + predator.phase) * 64;
        const targetY = predator.chasing ? p.y : predator.homeY + Math.cos(this.phase * .57 + predator.phase) * 30;
        const angle = Math.atan2(targetY - predator.y, targetX - predator.x);
        if (Math.abs(targetX - predator.x) > 5) predator.face = Math.sign(targetX - predator.x);
        let speed = predator.stagger > 0 ? -40 : (predator.chasing ? info.chase : info.patrol);
        if (predator.charge > 0) speed *= .12;
        const step = Math.min(Math.abs(speed) * dt, Math.hypot(targetX - predator.x, targetY - predator.y)) * Math.sign(speed);
        const oldX = predator.x;
        const oldY = predator.y;
        this.move(predator, Math.cos(angle) * step, Math.sin(angle) * step, Math.min(17, info.size * .62));
        if (range < 280 && predator.y > 2) {
          predator.strokeDistance += Math.hypot(predator.x - oldX, predator.y - oldY);
          if (predator.strokeDistance >= 93) {
            predator.strokeDistance = 0;
            const proximity = 1 - range / 280;
            const pan = W.clamp((predator.x - p.x) / 230, -.9, .9);
            this.announce('predator-swim', null, null, {
              volume: proximity * (predator.chasing ? 1 : .65), pan,
            });
          }
        }
        if (info.electric) {
          this.updateElectricAttack(predator, info, dt);
        } else if (predator.chasing && range < 10 + info.size * .67) {
          this.damage(info.damage, info.name, 'bite');
          predator.stagger = .55;
        }
        if (!p.lives) return;
      }
    }

    updateShots(dt) {
      for (const shot of this.shots) {
        shot.ttl -= dt;
        shot.x += Math.cos(shot.angle) * 540 * dt;
        shot.y += Math.sin(shot.angle) * 540 * dt;
        if (W.solid(shot.x, shot.y) || shot.y < -6) {
          shot.ttl = 0;
          continue;
        }
        for (const predator of this.predators) {
          if (predator.dead) continue;
          const info = W.predatorTypes[predator.type];
          if (Math.hypot(shot.x - predator.x, shot.y - predator.y) > info.size) continue;
          shot.ttl = 0;
          if (info.electric) {
            this.spark(shot.x, shot.y, '#b2e7ff', 8, 132);
            this.announce('ricochet');
          } else this.hitPredator(predator, shot.damage, shot.x, shot.y);
          break;
        }
      }
      this.shots = this.shots.filter(shot => shot.ttl > 0);
    }
  }

  window.DepthSimulation = { Dive, upgrades, consumables, knifeArc, knifeDuration, shieldDuration };
})();
