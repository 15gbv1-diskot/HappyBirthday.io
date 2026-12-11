export const lanes = [-1, 0, 1];
export const laneNames = ["левая", "средняя", "правая"];
export const warningRange = 245;
const cruise = 133;
const event = (at, kind, lanes, pull = 0) => ({ at, kind, lanes, pull });

export const hazards = {
  asteroid: { name: "Астероиды", color: "#ffc489", hull: 17, cargo: 15 },
  debris: { name: "Мусорное поле", color: "#ffcf9f", hull: 8, cargo: 9 },
  pirate: { name: "Пират захватил полосу", color: "#ff939b", hull: 14, cargo: 13 },
  gravity: { name: "Гравитационная аномалия", color: "#c5a6ff", hull: 0, cargo: 8 },
  tunnel: { name: "Сужение тоннеля", color: "#83ebf3", hull: 18, cargo: 17 },
};

export const contracts = [
  {
    destination: "Лунная станция",
    cargo: "Запас для автомата",
    rule: "Доставь Slurm за 24 секунды.",
    deadline: 24,
    payment: 280,
    routes: [
      { name: "Поле маяков", length: 2700, risk: "Спокойный", briefing: "Разреженные обломки и одиночные астероиды.",
        events: [
          event(430, "debris", [0]), event(780, "asteroid", [-1]), event(1100, "debris", [1]),
          event(1430, "asteroid", [0]), event(1770, "debris", [-1, 1]), event(2100, "asteroid", [-1]), event(2440, "debris", [0]),
        ] },
      { name: "Астероидный срез", length: 2170, risk: "Рискованный", briefing: "Меньше времени в пути. Астероиды встречаются попарно.",
        events: [
          event(350, "asteroid", [-1, 0]), event(605, "debris", [1]), event(850, "asteroid", [-1, 1]),
          event(1110, "asteroid", [0, 1]), event(1365, "debris", [-1]), event(1620, "pirate", []), event(1870, "asteroid", [-1, 0]),
        ] },
    ],
  },
  {
    destination: "Марсианский терминал",
    cargo: "Охлаждённая партия",
    rule: "Доставь Slurm с нагревом не выше 68%. Удары ускоряют нагрев.",
    heatLimit: 68,
    payment: 420,
    routes: [
      { name: "Дальний коридор", length: 2870, risk: "Спокойный", briefing: "Без погонь. Нагрев успеет приблизиться к пределу.",
        events: [
          event(440, "debris", [-1]), event(750, "asteroid", [0]), event(1100, "debris", [1]),
          event(1450, "asteroid", [-1, 1]), event(1760, "debris", [0]), event(2100, "asteroid", [1]), event(2490, "gravity", [-1], 1),
        ] },
      { name: "Пиратская дуга", length: 2260, risk: "Рискованный", briefing: "Ящик меньше греется. Пираты целятся в текущую полосу.",
        events: [
          event(360, "pirate", []), event(625, "asteroid", [-1, 0]), event(885, "pirate", []),
          event(1140, "debris", [0, 1]), event(1410, "pirate", []), event(1660, "asteroid", [-1, 1]), event(1945, "pirate", []),
        ] },
    ],
  },
  {
    destination: "Орбитальная ярмарка",
    cargo: "Хрупкая партия",
    rule: "Довези груз с целостностью от 75%. Резкие удары повреждают банки.",
    minimum: 75,
    payment: 550,
    routes: [
      { name: "Мусорный пояс", length: 3040, risk: "Спокойный", briefing: "Длинный облёт с редкими аномалиями и обломками.",
        events: [
          event(420, "debris", [0, 1]), event(760, "gravity", [0], -1), event(1130, "asteroid", [-1]),
          event(1500, "debris", [-1, 1]), event(1860, "pirate", []), event(2180, "gravity", [1], -1),
          event(2490, "asteroid", [0]), event(2790, "debris", [-1]),
        ] },
      { name: "Гравитационный тоннель", length: 2390, risk: "Рискованный", briefing: "Аномалии смещают корабль. В тоннеле полёт ускоряется.",
        events: [
          event(380, "gravity", [0], 1), event(650, "tunnel", [0, 1]), event(930, "pirate", []),
          event(1225, "gravity", [-1], 1), event(1500, "tunnel", [-1, 1]),
          event(1760, "tunnel", [-1, 0]), event(2070, "asteroid", [0, 1]),
        ] },
    ],
  },
];

export function newShift() {
  return {
    phase: "route", index: 0, route: null, delivered: 0, earnings: 0, time: 0, attempts: 0, collisions: 0,
    hull: 100, cargo: 100, heat: 8, lane: 0, steering: 0, distance: 0, elapsed: 0, eventIndex: 0,
    events: [], boost: true, boostTimer: 0, tunnel: false, hitFlash: 0,
  };
}

export function launch(state, routeIndex) {
  const route = contracts[state.index].routes[routeIndex];
  if (!route || (state.phase !== "route" && state.phase !== "report")) return false;
  Object.assign(state, {
    phase: "flight", route, routeIndex, elapsed: 0, distance: 0, lane: 0, steering: 0,
    eventIndex: 0, cargo: 100, heat: 8, boost: true, boostTimer: 0, tunnel: false, hitFlash: 0,
    result: null, events: route.events.map((hazard) => ({ ...hazard, lanes: [...hazard.lanes] })),
  });
  state.attempts += 1;
  return true;
}

export function upcoming(state) {
  const next = state.events[state.eventIndex];
  return next && next.at - state.distance <= warningRange ? next : null;
}

export function steer(state, lane) {
  if (state.phase !== "flight" || !lanes.includes(lane)) return false;
  state.steering = lane;
  return true;
}

export function accelerate(state) {
  if (state.phase !== "flight" || !state.boost) return false;
  state.boost = false;
  state.boostTimer = 1.58;
  return true;
}

function finish(state, reason) {
  const contract = contracts[state.index];
  const success = !reason;
  const earnings = success ? contract.payment + state.cargo + (state.routeIndex === 1 ? 65 : 0) : 0;
  state.result = { success, reason, earnings, time: state.elapsed, cargo: state.cargo, heat: state.heat };
  state.phase = "report";
  if (success) {
    state.delivered += 1;
    state.earnings += earnings;
  }
}

export function advanceFlight(state, dt) {
  if (state.phase !== "flight") return [];
  const messages = [];
  const contract = contracts[state.index];
  const next = state.events[state.eventIndex];
  state.elapsed += dt;
  state.time += dt;
  state.boostTimer = Math.max(0, state.boostTimer - dt);
  state.hitFlash = Math.max(0, state.hitFlash - dt);
  const slope = state.steering - state.lane;
  state.lane += Math.sign(slope) * Math.min(Math.abs(slope), 6.2 * dt);
  state.tunnel = next?.kind === "tunnel" && next.at - state.distance <= 136;
  const multiplier = (state.boostTimer > 0 ? 1.46 : 1) * (state.tunnel ? 1.21 : 1);
  state.distance += cruise * multiplier * dt;
  if (contract.heatLimit) state.heat += (2.54 + (state.boostTimer > 0 ? .22 : 0)) * dt;

  if (next?.kind === "pirate" && next.lanes.length === 0 && next.at - state.distance <= warningRange) {
    next.lanes.push(Math.round(state.lane));
  }
  if (next && state.distance >= next.at) {
    state.eventIndex += 1;
    if (next.lanes.includes(Math.round(state.lane))) {
      const { hull, cargo } = hazards[next.kind];
      state.collisions += 1;
      state.hull = Math.max(0, state.hull - hull);
      state.cargo = Math.max(0, state.cargo - cargo);
      state.hitFlash = .42;
      if (contract.heatLimit) state.heat += 9;
      if (next.kind === "gravity") {
        state.steering = Math.max(-1, Math.min(1, Math.round(state.lane) + next.pull));
        messages.push("gravity");
      } else {
        messages.push("hit");
      }
    } else {
      messages.push("clear");
    }
  }

  if (state.hull === 0) finish(state, "Корпус не выдержал. Корабль выбыл из смены.");
  else if (contract.deadline && state.elapsed > contract.deadline) finish(state, "Срок контракта вышел.");
  else if (state.distance >= state.route.length) {
    const spoiled = contract.heatLimit && state.heat > contract.heatLimit;
    const damaged = state.cargo < (contract.minimum ?? 1);
    finish(state, spoiled ? "Груз перегрелся. Терминал не принял партию."
      : damaged ? "Партия не прошла проверку целостности." : "");
  }
  if (state.phase === "report") messages.push("report");
  return messages;
}

export function chooseNext(state, retry = false) {
  if (state.phase !== "report" || state.hull === 0) return false;
  if (!retry && state.index + 1 >= contracts.length) return false;
  if (!retry) state.index += 1;
  Object.assign(state, {
    phase: "route", route: null, events: [], elapsed: 0, distance: 0,
    lane: 0, steering: 0, cargo: 100, heat: 8, eventIndex: 0, boost: true, boostTimer: 0, tunnel: false, hitFlash: 0,
  });
  return true;
}
