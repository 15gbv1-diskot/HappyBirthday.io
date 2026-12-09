export const floorHeight = 420;
export const heroSize = { width: 29, height: 39 };
export const starTime = 105;
export const starFalls = 2;

const slab = (x, y, width, type = "solid", detail = 0) => ({ x, y, width, type, detail });

export const levels = [
  {
    name: "Линия подачи",
    instruction: "Стрелки или A/D — движение. Пробел — прыжок. Смотри на стрелки конвейера: одна лента толкает вперёд, другая тянет назад.",
    width: 1090, goal: 1030, can: { x: 596, y: 189 },
    platforms: [
      slab(0, 347, 237), slab(291, 347, 160, "belt", 80), slab(510, 325, 142, "belt", -74),
      slab(555, 215, 83), slab(713, 301, 148), slab(922, 347, 168),
    ],
  },
  {
    name: "Склад подъёмников",
    instruction: "Смотри на рельсы платформ и прыгай, когда они подойдут ближе. Нажми зелёную кнопку по пути, чтобы открыть ворота.",
    width: 1205, goal: 1152, can: { x: 522, y: 133 },
    switch: { x: 747, y: 313 }, gate: { x: 1081, width: 13 },
    platforms: [
      slab(0, 347, 228), slab(304, 325, 118, "slide", 36), slab(485, 284, 116, "lift", 37),
      slab(665, 313, 137), slab(862, 285, 140), slab(1057, 347, 148),
    ],
  },
  {
    name: "Цех розлива",
    instruction: "Треснувшая плитка скоро упадёт. Пружина подбросит тебя к розливу, а в голубой зоне прыжок длится дольше.",
    width: 1225, goal: 1166, can: { x: 679, y: 130 },
    lowGravity: { x: 632, width: 382 },
    platforms: [
      slab(0, 347, 190), slab(243, 339, 108, "fragile"), slab(400, 316, 95, "fragile"),
      slab(548, 345, 102, "spring"), slab(658, 158, 69), slab(725, 257, 133),
      slab(922, 279, 116, "fragile"), slab(1100, 333, 125),
    ],
  },
];

export function newRun() {
  const run = { section: 0, time: 0, falls: 0, collected: new Set(), done: false };
  resetCheckpoint(run);
  return run;
}

function resetCheckpoint(run) {
  const level = levels[run.section];
  run.sectionTime = 0;
  run.gateOpen = false;
  run.cracks = new Map();
  run.boost = true;
  run.jumpBuffer = 0;
  run.coyote = .09;
  run.hero = { x: 40, y: level.platforms[0].y - heroSize.height, vx: 0, vy: 0, ground: 0, face: 1 };
}

export function platformPosition(platform, time) {
  const motion = Math.sin(time * 2.25 + .45) * platform.detail;
  return {
    x: platform.x + (platform.type === "slide" ? motion : 0),
    y: platform.y + (platform.type === "lift" ? motion : 0),
    width: platform.width,
  };
}

function nearHero(hero, x, y, width, height) {
  return hero.x < x + width && hero.x + heroSize.width > x && hero.y < y + height && hero.y + heroSize.height > y;
}

function approach(value, goal, step) {
  return value + Math.sign(goal - value) * Math.min(Math.abs(goal - value), step);
}

export function tick(run, input, dt) {
  if (run.done) return [];
  const events = [];
  const level = levels[run.section];
  const hero = run.hero;
  const previous = run.sectionTime;
  run.time += dt;
  run.sectionTime += dt;
  const originalGround = hero.ground;
  if (originalGround !== null && (run.cracks.get(originalGround) ?? Infinity) <= run.sectionTime) hero.ground = null;
  const surface = hero.ground === null ? null : level.platforms[hero.ground];
  const originalBottom = hero.y + heroSize.height;
  const originalX = hero.x;
  const positions = level.platforms.map((platform) => platformPosition(platform, run.sectionTime));
  if (surface) {
    const old = platformPosition(surface, previous);
    hero.x += positions[hero.ground].x - old.x;
    hero.y += positions[hero.ground].y - old.y;
  }
  run.coyote = surface ? .09 : Math.max(0, run.coyote - dt);
  run.jumpBuffer = input.jump ? .13 : Math.max(0, run.jumpBuffer - dt);
  const pace = (input.sensitivity ?? 1) * 247;
  hero.vx = approach(hero.vx, input.axis * pace, (surface ? 2400 : 1550) * dt);
  if (input.axis) hero.face = Math.sign(input.axis);
  hero.x += (hero.vx + (surface?.type === "belt" ? surface.detail : 0)) * dt;
  hero.x = Math.min(level.width - heroSize.width, Math.max(0, hero.x));
  if (level.gate && !run.gateOpen) {
    const { x, width } = level.gate;
    if (originalX + heroSize.width <= x && hero.x + heroSize.width > x) {
      hero.x = x - heroSize.width;
      hero.vx = 0;
    } else if (originalX >= x + width && hero.x < x + width) {
      hero.x = x + width;
      hero.vx = 0;
    }
  }

  if (input.boost && run.boost) {
    run.boost = false;
    run.jumpBuffer = run.coyote = 0;
    hero.vy = -790;
    events.push("boost");
  } else if (run.jumpBuffer > 0 && run.coyote > 0) {
    run.jumpBuffer = run.coyote = 0;
    hero.vy = -620;
  }
  const zone = level.lowGravity;
  const center = hero.x + heroSize.width / 2;
  const low = zone && center >= zone.x && center <= zone.x + zone.width;
  hero.vy = Math.min(hero.vy + (low ? 1020 : 1620) * dt, 950);
  hero.y += hero.vy * dt;
  hero.ground = null;

  if (hero.vy >= 0) {
    let best = Infinity;
    positions.forEach(({ x, y, width }, index) => {
      if (hero.x + heroSize.width <= x || hero.x >= x + width || y >= best) return;
      if ((run.cracks.get(index) ?? Infinity) <= run.sectionTime) return;
      const oldY = platformPosition(level.platforms[index], previous).y;
      if (originalBottom <= oldY + 2 && hero.y + heroSize.height >= y) {
        best = y;
        hero.ground = index;
      }
    });
    if (hero.ground !== null) {
      hero.y = best - heroSize.height;
      hero.vy = 0;
      const landed = level.platforms[hero.ground];
      if (landed.type === "spring") {
        hero.vy = -815;
        hero.ground = null;
        events.push("spring");
      } else if (landed.type === "fragile" && !run.cracks.has(hero.ground)) {
        run.cracks.set(hero.ground, run.sectionTime + .66);
        events.push("crack");
      }
    }
  }

  if (level.switch && !run.gateOpen && nearHero(hero, level.switch.x - 19, level.switch.y - 47, 38, 47)) {
    run.gateOpen = true;
    events.push("switch");
  }
  const { can } = level;
  if (!run.collected.has(run.section) && nearHero(hero, can.x - 15, can.y - 18, 30, 36)) {
    run.collected.add(run.section);
    events.push("can");
  }

  if (hero.y > floorHeight + 66) {
    run.falls += 1;
    resetCheckpoint(run);
    events.push("fall");
  } else if (center >= level.goal && hero.y + heroSize.height >= level.platforms.at(-1).y - 36 && hero.y < level.platforms.at(-1).y) {
    if (run.section === levels.length - 1) {
      run.done = true;
      events.push("win");
    } else {
      run.section += 1;
      resetCheckpoint(run);
      events.push("checkpoint");
    }
  }
  return events;
}

export function runResult(run) {
  const seconds = Math.ceil(run.time);
  const cans = run.collected.size;
  const efficient = seconds <= starTime && run.falls <= starFalls;
  return {
    seconds, cans, efficient, stars: 1 + Number(cans === levels.length) + Number(efficient),
    score: Math.max(0, 1000 + cans * 200 - seconds * 2 - run.falls * 70),
  };
}
