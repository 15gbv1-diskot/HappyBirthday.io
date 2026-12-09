export const world = { width: 1640, height: 1120, road: 116 };
export const columns = [125, 455, 795, 1135, 1475];
export const rows = [125, 415, 705, 995];
export const contracts = [
  { address: "Кафе у пляжа", x: 1475, y: 125, pay: 350, limit: 46, minimum: 1,
    rule: "На доставку 46 секунд. Остановись в светящемся круге перед кафе." },
  { address: "Гараж у канала", x: 1135, y: 995, pay: 470, minimum: 65,
    rule: "Привези ящик с целостностью от 65%. Блокпост готовится у южного въезда на центральном проспекте." },
  { address: "Ночная точка", x: 125, y: 705, pay: 620, minimum: 1, quiet: 166,
    rule: "Сбавь ход в круге и дождись момента, когда рядом не будет патруля. Блокпост готовится на набережной." },
];

export const blocks = [];
for (let row = 0; row < rows.length - 1; row += 1) {
  for (let column = 0; column < columns.length - 1; column += 1) {
    blocks.push({
      row, column, x: columns[column] + 67, y: rows[row] + 67,
      w: columns[column + 1] - columns[column] - 134,
      h: rows[row + 1] - rows[row] - 134,
      park: (row === 0 && column === 1) || (row === 2 && column === 0),
    });
  }
}

export const buildings = blocks.flatMap((block) => {
  if (block.park) return [];
  const { x, y, w, h, row, column } = block;
  return [
    { x: x + 12, y: y + 10, w: w * .46, h: h - 20, paint: (row + column) % 4 },
    { x: x + w * .59, y: y + 16, w: w * .34, h: h - 37, paint: (row + column + 1) % 4 },
  ];
});

const barricades = [
  { x: 747, y: 532, w: 96, h: 13 },
  { x: 320, y: 656, w: 14, h: 98 },
];
const solidTerrain = [...buildings, { x: 1547, y: 0, w: world.width - 1547, h: world.height }];
export const parkingCones = [{ x: 570, y: 306 }, { x: 609, y: 270 }, { x: 245, y: 865 }];
const trafficPaths = [
  [[455, 99], [1501, 99], [1501, 1021], [429, 1021], [429, 99]],
  [[99, 441], [1161, 441], [1161, 969], [99, 969]],
  [[821, 389], [117, 389], [99, 679], [821, 679]],
  [[112, 99], [479, 99], [479, 681], [99, 681]],
];
const copSpawns = [
  [795, 415], [455, 995], [1475, 415], [795, 705],
];
const policeRoutes = [
  [[795, 415], [795, 125], [1135, 125], [1135, 415]],
  [[455, 995], [455, 705], [795, 705], [795, 995]],
  [[1475, 415], [1475, 705], [1135, 705], [1135, 415]],
  [[795, 705], [455, 705], [455, 415], [795, 415]],
];

export const deliveryRadius = 57;
export const escapeDuration = 19;
const carRadius = 14;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const approach = (value, goal, step) => value + Math.sign(goal - value) * Math.min(Math.abs(goal - value), step);

function nearest(value, list) {
  return list.reduce((best, location) => Math.abs(location - value) < Math.abs(best - value) ? location : best);
}

function rectangleHit(x, y, r, rect) {
  return Math.hypot(x - clamp(x, rect.x, rect.x + rect.w), y - clamp(y, rect.y, rect.y + rect.h)) < r;
}

function makeRoute(positions) {
  let length = 0;
  const segments = positions.map(([x, y], i) => {
    const [ex, ey] = positions[(i + 1) % positions.length];
    const dx = ex - x;
    const dy = ey - y;
    const size = Math.hypot(dx, dy);
    const segment = { x, y, dx, dy, size, start: length, angle: Math.atan2(dy, dx) };
    length += size;
    return segment;
  });
  return { segments, length };
}
const trafficRoutes = trafficPaths.map(makeRoute);

function trafficAt(time, index) {
  const { segments, length } = trafficRoutes[index];
  const travel = (time * (81 + index * 6) + index * 330 + 240) % length;
  const segment = segments.find(({ start, size }) => travel < start + size) ?? segments.at(-1);
  const fraction = (travel - segment.start) / segment.size;
  return { x: segment.x + segment.dx * fraction, y: segment.y + segment.dy * fraction, angle: segment.angle, index };
}

export function newDrive() {
  const state = {
    phase: "brief", index: -1, time: 0, delivered: 0, cash: 0, health: 100, cargo: 100, nitro: 1,
    car: { x: 125, y: 125, angle: 0, vx: 0, vy: 0, speed: 0 },
    traffic: [], cops: [], roadblock: null, blocked: false, outcome: "", incident: 0, slip: false, boosting: false,
    cones: new Set(),
  };
  startContract(state);
  return state;
}

export function startContract(state) {
  state.index += 1;
  state.phase = "brief";
  state.age = state.stop = state.brakeAge = state.incident = 0;
  Object.assign(state.car, { vx: 0, vy: 0, speed: 0 });
  state.cargo = 100;
  state.nitro = 1;
  state.slip = state.boosting = false;
  state.waiting = false;
  state.traffic = trafficRoutes.map((_, i) => trafficAt(state.time, i));
  state.cops = copSpawns.slice(0, state.index + 1).map(([x, y], index) => ({
    x, y, index, angle: 0, engaged: 0, patrol: 1, target: null,
  }));
  state.roadblock = barricades[state.index - 1] ?? null;
  state.blocked = false;
  return state;
}

function movePolice(state, cop, dt) {
  const gap = distance(cop, state.car);
  cop.engaged = state.phase === "escape" || gap < 224 + state.index * 26 ? 4 : Math.max(0, cop.engaged - dt);
  if (!cop.target || distance(cop, cop.target) < 4) {
    const onX = nearest(cop.x, columns);
    const onY = nearest(cop.y, rows);
    const route = policeRoutes[cop.index];
    let order;
    if (cop.engaged) {
      order = [nearest(state.car.x, columns), nearest(state.car.y, rows)];
    } else {
      if (Math.hypot(cop.x - route[cop.patrol][0], cop.y - route[cop.patrol][1]) < 8) cop.patrol = (cop.patrol + 1) % route.length;
      order = route[cop.patrol];
    }
    const xStep = columns[columns.indexOf(onX) + Math.sign(order[0] - onX)];
    const yStep = rows[rows.indexOf(onY) + Math.sign(order[1] - onY)];
    if (cop.engaged && onX === order[0] && onY === order[1]) {
      const vertical = Math.abs(state.car.x - onX) < Math.abs(state.car.y - onY);
      cop.target = vertical ? { x: onX, y: state.car.y } : { x: state.car.x, y: onY };
    } else if (onX !== order[0] && (onY === order[1] || Math.abs(order[0] - onX) >= Math.abs(order[1] - onY))) {
      cop.target = { x: Math.abs(cop.y - onY) > 4 ? onX : xStep, y: onY };
    } else {
      cop.target = { x: onX, y: Math.abs(cop.x - onX) > 4 ? onY : yStep };
    }
  }
  const dx = cop.target.x - cop.x;
  const dy = cop.target.y - cop.y;
  const length = Math.hypot(dx, dy);
  if (length < .1) return;
  const movement = Math.min(length, (cop.engaged ? 159 + state.index * 24 : 102) * dt);
  cop.angle = Math.atan2(dy, dx);
  cop.x += dx / length * movement;
  cop.y += dy / length * movement;
}

function damage(state, impact, patrol) {
  if (impact < 34 || state.incident > 0) return false;
  state.incident = .58;
  state.health = Math.max(0, state.health - Math.round(impact / 22) - (patrol ? 5 : 0));
  state.cargo = Math.max(0, state.cargo - Math.max(0, Math.round((impact - 92) / 10)));
  return true;
}

function drive(state, input, dt) {
  const car = state.car;
  const braking = input.throttle < 0 && car.speed > 15;
  state.brakeAge = input.throttle < 0 ? state.brakeAge + dt : 0;
  const reverse = input.throttle < 0 && (!input.auto || state.brakeAge >= .56);
  state.boosting = Boolean(input.nitro && state.nitro > 0 && input.throttle >= 0);
  if (state.boosting) state.nitro = Math.max(0, state.nitro - dt / 1.65);
  const target = state.boosting ? 442
    : braking ? 0
      : reverse ? -104
        : input.throttle > 0 || (input.auto && input.throttle === 0) ? (input.auto ? 222 : 308) : 0;
  car.speed = approach(car.speed, target, (state.boosting ? 390 : braking || input.handbrake ? 590 : target === 0 ? 205 : 247) * dt);
  const power = clamp(Math.abs(car.speed) / 125, .36, 1);
  const direction = car.speed < -18 ? -1 : 1;
  car.angle += input.steer * (input.handbrake ? 3.75 : 2.85) * power * direction * dt;
  if (input.handbrake) car.speed = approach(car.speed, 22 * direction, 275 * dt);
  state.slip = Boolean(input.handbrake && Math.abs(car.speed) > 85 && input.steer);
  const grip = Math.min(1, (state.slip ? 3.8 : 10) * dt);
  car.vx += (Math.cos(car.angle) * car.speed - car.vx) * grip;
  car.vy += (Math.sin(car.angle) * car.speed - car.vy) * grip;
  const velocity = Math.hypot(car.vx, car.vy);
  const x = clamp(car.x + car.vx * dt, carRadius, world.width - carRadius);
  const y = clamp(car.y + car.vy * dt, carRadius, world.height - carRadius);
  const obstacles = state.blocked ? [...solidTerrain, state.roadblock] : solidTerrain;
  const horizontal = obstacles.some((rect) => rectangleHit(x, car.y, carRadius, rect));
  const vertical = obstacles.some((rect) => rectangleHit(horizontal ? car.x : x, y, carRadius, rect));
  if (!horizontal) car.x = x;
  if (!vertical) car.y = y;
  const collider = state.incident === 0 && [...state.traffic, ...state.cops].find((driver) => distance(driver, car) < 24);
  if (collider && Math.hypot(car.x - collider.x, car.y - collider.y) > 0) {
    const push = 24 / distance(collider, car);
    const ox = clamp(collider.x + (car.x - collider.x) * push, carRadius, world.width - carRadius);
    const oy = clamp(collider.y + (car.y - collider.y) * push, carRadius, world.height - carRadius);
    if (obstacles.every((rect) => !rectangleHit(ox, oy, carRadius, rect))) {
      car.x = ox;
      car.y = oy;
    }
  }
  if (horizontal || vertical || collider) {
    car.speed *= collider ? .68 : .43;
    if (horizontal || collider) car.vx *= -.24;
    if (vertical || collider) car.vy *= -.24;
    const damaged = damage(state, collider?.engaged ? Math.max(velocity, 100) : velocity, Boolean(collider?.engaged));
    if (collider && !damaged) state.incident = .18;
    return damaged;
  }
  return false;
}

function settle(state, success, reason) {
  const order = contracts[state.index];
  state.phase = "between";
  state.outcome = reason;
  state.payment = success ? order.pay + Math.floor(state.cargo * 1.4) + (order.limit ? Math.floor(Math.max(0, order.limit - state.age) * 2) : 0) : 0;
  state.cash += state.payment;
  if (success) state.delivered += 1;
  if (state.health <= 0) state.phase = "done";
}

export function tickDrive(state, input, dt) {
  if (state.phase !== "drive" && state.phase !== "escape") return [];
  const events = [];
  state.age += dt;
  state.time += dt;
  state.incident = Math.max(0, state.incident - dt);
  state.traffic = trafficRoutes.map((_, i) => trafficAt(state.time, i));
  for (const cop of state.cops) movePolice(state, cop, dt);
  if (state.roadblock && !state.blocked && state.age > 6 && distance(state.car, state.roadblock) > 75) {
    state.blocked = true;
    events.push("roadblock");
  }
  if (drive(state, input, dt)) events.push("impact");
  parkingCones.forEach((cone, index) => {
    if (state.cones.has(index) || distance(cone, state.car) > 18) return;
    state.cones.add(index);
    if (Math.abs(state.car.speed) > 105) {
      state.health = Math.max(0, state.health - 1);
      state.car.speed *= .91;
      events.push("cone");
    }
  });

  if (state.phase === "escape") {
    if (state.health <= 0 || state.age >= escapeDuration) {
      state.phase = "done";
      if (state.health > 0) state.cash += 340;
      state.outcome = state.health > 0 ? "Бонусная погоня пройдена. +340 к оплате." : "Машина выбыла во время бонусной погони. Оплата за доставки сохранена.";
      events.push("done");
    }
    return events;
  }
  const order = contracts[state.index];
  const inZone = distance(state.car, order) <= deliveryRadius;
  const quiet = !order.quiet || state.cops.every((cop) => distance(cop, order) > order.quiet);
  state.stop = inZone && quiet && Math.hypot(state.car.vx, state.car.vy) < 68 ? state.stop + dt : 0;
  state.waiting = inZone && !quiet;
  if (state.health <= 0) settle(state, false, "Машина вышла из строя.");
  else if (state.cargo < order.minimum) settle(state, false, "Ящик не прошёл проверку груза.");
  else if (order.limit && state.age >= order.limit) settle(state, false, "Срок первого заказа вышел.");
  else if (state.stop >= .29) settle(state, true, "Заказ принят.");
  if (state.phase === "done") events.push("done");
  else if (state.phase === "between") events.push("delivery");
  return events;
}

export function beginEscape(state) {
  state.phase = "escape";
  state.age = 0;
  const [x, y] = copSpawns.at(-1);
  state.cops.push({ x, y, index: 3, angle: 0, patrol: 1, engaged: 0, target: null });
  state.nitro = Math.max(.45, state.nitro);
}
