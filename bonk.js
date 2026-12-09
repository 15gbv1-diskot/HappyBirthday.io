import { gameRecord, saveProfile } from "./src/profile.js";

const bonkLanes = [
  [[0, 13], [32, 13], [43, 9], [59, 9], [75, 31], [96, 31]],
  [[0, 51], [29, 51], [42, 55], [59, 55], [75, 31], [96, 31]],
].map((points) => {
  let length = 0;
  const segments = points.slice(1).map(([x, y], index) => {
    const [fromX, fromY] = points[index];
    const dx = x - fromX;
    const dy = y - fromY;
    const distance = Math.hypot(dx, dy);
    const segment = { x: fromX, y: fromY, dx, dy, start: length, distance };
    length += distance;
    return segment;
  });
  return { points, segments, length };
});

const bonkPads = [[22, 24], [22, 40], [49, 21], [49, 43], [69, 42], [86, 21]];
const bonkUpgradeCost = 32;
const bonkBaseHealth = 8;
const bonkTurrets = {
  scout: { name: "Разведчик", cost: 42, reach: 21, hit: 12, interval: .42, color: "#ffe289", icon: "Р" },
  soldier: { name: "Ракетчик", cost: 56, reach: 24, hit: 32, interval: 1.12, splash: 6, color: "#ff9f79", icon: "Рк" },
  heavy: { name: "Тяжеловес", cost: 60, reach: 25, hit: 22, interval: .60, color: "#ffc4aa", icon: "Т" },
  engineer: { name: "Инженер", cost: 34, reach: 19, hit: 5, interval: .56, color: "#a9eaff", icon: "И" },
};
const bonkRobots = {
  r: { speed: 13, hp: 34, size: 2.1, damage: 1, reward: 5 },
  f: { speed: 19, hp: 24, size: 1.65, damage: 1, reward: 5 },
  h: { speed: 8, hp: 116, size: 2.9, damage: 2, reward: 12 },
};
const robotLabels = { r: "обычных", f: "быстрых", h: "тяжёлых" };
const bonkWaves = [
  { interval: .85, units: "0r 0r 0r 0r 0r 0r", briefing: "Первая группа идёт по синему маршруту. Разведчик успеет остановить мелких роботов." },
  { interval: .74, units: "1f 1f 1r 1f 1r 1f 1r", briefing: "Снизу бегут быстрые роботы. Прикрой оранжевый маршрут. Bonk! пригодится, когда группа соберётся вместе." },
  { interval: .68, units: "0r 1r 0f 1r 0r 1f 0h 1r 0r", briefing: "Атакуют с обеих сторон. Тяжёлый робот спустится с верхней линии ближе к концу волны." },
  { interval: .61, units: "1h 0f 1r 0r 1f 0h 1h 0f 1r 0r 1r", briefing: "Тяжёлые идут по обоим маршрутам. Инженер у слияния даст соседним бойцам время." },
  { interval: .55, units: "0f 1f 0r 1r 0h 1h 1f 0f 1h 0h 0r 1r 0f 1f 0h 1h", briefing: "Последняя волна. Прикрой ворота и прибереги банку до того момента, когда тяжёлые соберутся у склада." },
].map((wave) => ({
  ...wave,
  units: wave.units.split(" ").map(([lane, type]) => ({ lane: Number(lane), type })),
}));

function bonkPosition(robot) {
  const lane = bonkLanes[robot.lane];
  const segment = lane.segments.find(({ start, distance }) => robot.position <= start + distance) ?? lane.segments.at(-1);
  const fraction = Math.min(1, (robot.position - segment.start) / segment.distance);
  return { x: segment.x + segment.dx * fraction, y: segment.y + segment.dy * fraction, angle: Math.atan2(segment.dx, segment.dy) };
}

export function mountGame(container, { portrait, label, leave, musicEnabled, toggleMusic }) {
  container.replaceChildren(document.querySelector("#bonk-template").content.cloneNode(true));
  const find = (selector) => container.querySelector(selector);
  const map = find(".bonk-map");
  const narrowScreen = matchMedia("(max-width: 760px)");
  const sidebar = find(".bonk-side");
  const canvas = find(".bonk-2d");
  const renderNotice = find(".bonk-rendering");
  const context = canvas.getContext("2d");
  const tip = find(".bonk-tip");
  const status = find(".bonk-status");
  const selection = find(".bonk-selection");
  const start = find(".bonk-start");
  const board = find(".bonk-board");
  const config = find(".bonk-config");
  const buildOptions = find(".bonk-build");
  const upgrade = find(".bonk-upgrade");
  const go = find(".bonk-go");
  const boost = find(".bonk-boost");
  const pause = find(".bonk-pause");
  const pauseDialog = find(".bonk-dialog");
  const speed = find(".bonk-speed");
  const incoming = find(".bonk-incoming");
  const replay = find(".bonk-replay");
  const record = gameRecord("tf2");
  const listeners = new AbortController();
  find(".bonk-cat").src = portrait;
  find(".bonk-cover").src = label;
  find(".bonk-back").addEventListener("click", leave);
  find(".bonk-exit").addEventListener("click", leave);
  context.setTransform(canvas.width / 100, 0, 0, canvas.height / 64, 0, 0);

  let state;
  let selected = 0;
  let requestId;
  let previousTime;
  let scene3d;
  let disposed = false;
  let pausedWave = false;
  let pace = 1;

  const padButtons = bonkPads.map(([x, y], index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.style.left = `${x}%`;
    button.style.top = `${y / 64 * 100}%`;
    button.addEventListener("click", () => {
      selected = index;
      renderControls();
      drawMap();
    });
    return button;
  });
  find(".bonk-pads").replaceChildren(...padButtons);
  const buildButtons = [...buildOptions.querySelectorAll("button")];

  function placePads(points) {
    points.forEach(({ x, y }, index) => {
      padButtons[index].style.left = `${x}%`;
      padButtons[index].style.top = `${y}%`;
    });
  }

  function useFlatMap() {
    scene3d?.dispose();
    scene3d = undefined;
    delete map.dataset.view;
    placePads(bonkPads.map(([x, y]) => ({ x, y: y / 64 * 100 })));
    renderNotice.textContent = "3D недоступно. Игра продолжится на плоской карте.";
    if (state) drawMap();
  }

  renderNotice.textContent = "Загружаю 3D-сцену…";
  void import("./src/bonk/scene.js").then(({ createBonkScene }) => {
    if (disposed) return;
    scene3d = createBonkScene(map, { lanes: bonkLanes, pads: bonkPads, groundView: placePads, onLost: useFlatMap });
    if (!scene3d) {
      useFlatMap();
      return;
    }
    map.dataset.view = "three";
    renderNotice.textContent = "";
    if (state) drawMap();
  }).catch(() => {
    if (!disposed) useFlatMap();
  });

  function drawMap() {
    if (scene3d) {
      scene3d.draw({ state, selected, typeOf: bonkTurrets, robotPosition: bonkPosition });
      return;
    }
    context.fillStyle = "#342d28";
    context.fillRect(0, 0, 100, 64);
    context.strokeStyle = "#504137";
    context.lineWidth = .16;
    for (let x = 0; x <= 100; x += 8) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, 64);
      context.stroke();
    }
    for (let y = 0; y <= 64; y += 8) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(100, y);
      context.stroke();
    }

    bonkLanes.forEach(({ points }, index) => {
      context.beginPath();
      points.forEach(([x, y], point) => {
        if (point === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.lineJoin = "round";
      context.strokeStyle = "#1e2022";
      context.lineWidth = 9;
      context.stroke();
      context.strokeStyle = index === 0 ? "#65b6db" : "#f09b63";
      context.lineWidth = .6;
      context.setLineDash([2.5, 1.25]);
      context.stroke();
      context.setLineDash([]);
    });
    context.fillStyle = "#fbc965";
    context.fillRect(94, 24, 5, 14);
    context.fillStyle = "#6c4731";
    context.fillRect(95, 25, 4, 12);
    for (let y = 27; y < 37; y += 2) context.fillRect(94, y, 5, .45);

    const picked = state.turrets[selected];
    if (picked) {
      const [x, y] = bonkPads[selected];
      context.beginPath();
      context.arc(x, y, bonkTurrets[picked.type].reach + (picked.level - 1) * 2.5, 0, Math.PI * 2);
      context.fillStyle = "#ffda7415";
      context.fill();
      context.strokeStyle = "#ffda7480";
      context.lineWidth = .35;
      context.stroke();
    }

    state.effects.forEach(({ x, y, target, color }) => {
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(target.x, target.y);
      context.strokeStyle = color;
      context.lineWidth = .58;
      context.stroke();
    });
    state.robots.forEach((robot) => {
      const { x, y } = bonkPosition(robot);
      const unit = bonkRobots[robot.type];
      const { size } = unit;
      context.fillStyle = robot.slowed > state.elapsed ? "#b1efff" : robot.type === "h" ? "#ffaf99" : "#deecf2";
      context.fillRect(x - size, y - size, size * 2, size * 2);
      context.fillStyle = "#28333c";
      context.fillRect(x - size * .72, y - size * .45, size * 1.4, size * .68);
      context.fillStyle = "#332324";
      context.fillRect(x - size, y - size - 1.2, size * 2, .5);
      context.fillStyle = "#b8efa5";
      context.fillRect(x - size, y - size - 1.2, size * 2 * Math.max(0, robot.hp / unit.hp), .5);
    });
  }

  function renderHud() {
    find(".bonk-wave").textContent = `${state.wave + 1} / ${bonkWaves.length}`;
    find(".bonk-budget").textContent = state.budget;
    find(".bonk-health").textContent = `${state.health} / ${bonkBaseHealth}`;
  }

  function renderControls() {
    const ready = state.phase === "ready";
    const active = state.phase === "active" || state.phase === "paused";
    const turret = state.turrets[selected];
    sidebar.dataset.phase = state.phase;
    padButtons.forEach((button, index) => {
      const built = state.turrets[index];
      button.textContent = built ? bonkTurrets[built.type].icon + built.level : index + 1;
      button.dataset.turret = built?.type ?? "";
      button.setAttribute("aria-label", `Площадка ${index + 1}${built ? `, ${bonkTurrets[built.type].name}, уровень ${built.level}` : ", свободна"}`);
      button.setAttribute("aria-pressed", String(selected === index));
      button.classList.toggle("is-boosted", Boolean(built && active && built.boostUntil > state.elapsed));
    });
    selection.textContent = `Площадка ${selected + 1} · ${turret ? `${bonkTurrets[turret.type].name}, уровень ${turret.level}` : "свободна"}`;
    config.hidden = !ready;
    incoming.hidden = !ready;
    if (ready) {
      const { units } = bonkWaves[state.wave];
      incoming.replaceChildren(...["Синий", "Оранжевый"].map((name, lane) => {
        const row = document.createElement("li");
        const count = Object.keys(robotLabels).flatMap((type) => {
          const quantity = units.filter((unit) => unit.lane === lane && unit.type === type).length;
          return quantity ? [`${quantity} ${robotLabels[type]}`] : [];
        });
        row.dataset.lane = String(lane);
        row.textContent = `${name}: ${count.length ? count.join(" · ") : "свободен"}`;
        return row;
      }));
    }
    buildOptions.hidden = Boolean(turret);
    buildButtons.forEach((button) => {
      button.disabled = !ready || Boolean(turret) || state.budget < bonkTurrets[button.dataset.turret].cost;
    });
    upgrade.hidden = !turret;
    upgrade.disabled = !ready || !turret || turret.level === 2 || state.budget < bonkUpgradeCost;
    upgrade.textContent = turret?.level === 2 ? "Максимальный уровень" : `Улучшить · ${bonkUpgradeCost} детали`;
    go.hidden = !ready;
    boost.hidden = !active;
    boost.disabled = state.phase !== "active" || !turret || state.boostUsed;
    boost.textContent = state.boostUsed ? "Bonk! использован" : "Bonk! · ускорить";
    pause.disabled = state.phase !== "ready" && !active;
    speed.hidden = !active;
    speed.setAttribute("aria-pressed", String(pace === 2));
    speed.textContent = `Темп ×${pace}`;
    replay.hidden = state.phase !== "win" && state.phase !== "loss";
    renderHud();
  }

  function startRun() {
    record.launches += 1;
    saveProfile();
    pace = 1;
    state = {
      phase: "ready", wave: 0, health: bonkBaseHealth, budget: 105,
      turrets: Array(bonkPads.length).fill(null), robots: [], effects: [], elapsed: 0,
    };
    selected = 0;
    find(".bonk-cover").hidden = true;
    start.hidden = true;
    board.hidden = false;
    tip.textContent = bonkWaves[0].briefing;
    status.textContent = "Выбери площадку и поставь бойца перед первой волной.";
    renderControls();
    drawMap();
    padButtons[0].focus();
  }

  buildOptions.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-turret]");
    if (!button || state.phase !== "ready" || state.turrets[selected]) return;
    const type = button.dataset.turret;
    const turret = bonkTurrets[type];
    if (state.budget < turret.cost) return;
    state.budget -= turret.cost;
    state.turrets[selected] = { type, level: 1, readyAt: 0, boostUntil: 0 };
    status.textContent = `${turret.name} занял площадку ${selected + 1}.`;
    renderControls();
    drawMap();
    (upgrade.disabled ? padButtons[selected] : upgrade).focus({ preventScroll: true });
  });

  upgrade.addEventListener("click", () => {
    const turret = state.turrets[selected];
    if (state.phase !== "ready" || !turret || turret.level >= 2 || state.budget < bonkUpgradeCost) return;
    state.budget -= bonkUpgradeCost;
    turret.level += 1;
    status.textContent = `Боец на площадке ${selected + 1} улучшен. Урон и радиус увеличены.`;
    renderControls();
    drawMap();
    padButtons[selected].focus({ preventScroll: true });
  });

  function startWave() {
    if (state.phase !== "ready") return;
    state.phase = "active";
    state.elapsed = 0;
    state.spawned = 0;
    state.boostUsed = false;
    state.turrets.forEach((turret) => {
      if (turret) {
        turret.readyAt = 0;
        turret.boostUntil = 0;
        turret.lastAttack = undefined;
      }
    });
    status.textContent = `Волна ${state.wave + 1} началась. Выбери бойца, чтобы ускорить его банкой Bonk!`;
    renderControls();
    (boost.disabled ? pause : boost).focus({ preventScroll: true });
    if (narrowScreen.matches) map.scrollIntoView({ block: "start" });
    queueFrame();
  }

  function advanceWave(delta) {
    const wave = bonkWaves[state.wave];
    state.elapsed += delta;
    if (state.spawned < wave.units.length && state.elapsed >= state.spawned * wave.interval) {
      const unit = wave.units[state.spawned];
      state.robots.push({ ...unit, hp: bonkRobots[unit.type].hp, position: 0, slowed: 0 });
      state.spawned += 1;
    }
    state.effects = state.effects.filter(({ end }) => end > state.elapsed);
    state.robots.forEach((robot) => {
      const speed = bonkRobots[robot.type].speed * (robot.slowed > state.elapsed ? .62 : 1);
      robot.position += speed * delta;
    });
    state.turrets.forEach((turret, index) => {
      if (!turret || turret.readyAt > state.elapsed) return;
      const spec = bonkTurrets[turret.type];
      const [x, y] = bonkPads[index];
      const reach = spec.reach + (turret.level - 1) * 2.5;
      let target;
      let closest = Infinity;
      for (const robot of state.robots) {
        const remaining = bonkLanes[robot.lane].length - robot.position;
        if (robot.hp <= 0 || remaining <= 0 || remaining >= closest) continue;
        const point = bonkPosition(robot);
        if (Math.hypot(point.x - x, point.y - y) > reach) continue;
        closest = remaining;
        target = robot;
      }
      if (!target) return;
      const support = state.turrets.some((ally, i) => i !== index && ally?.type === "engineer" &&
        Math.hypot(bonkPads[i][0] - x, bonkPads[i][1] - y) <= 23);
      turret.readyAt = state.elapsed + spec.interval * (turret.boostUntil > state.elapsed ? .48 : 1) * (support ? .84 : 1);
      const damage = spec.hit * (turret.level === 2 ? 1.65 : 1);
      const point = bonkPosition(target);
      target.hp -= damage;
      if (turret.type === "engineer") target.slowed = state.elapsed + .9;
      if (spec.splash) {
        state.robots.forEach((neighbor) => {
          if (neighbor === target || neighbor.hp <= 0) return;
          const other = bonkPosition(neighbor);
          if (Math.hypot(point.x - other.x, point.y - other.y) <= spec.splash) neighbor.hp -= damage * .55;
        });
      }
      turret.aim = point;
      turret.lastAttack = state.elapsed;
      state.effects.push({ x, y, target: point, color: spec.color, end: state.elapsed + .12 });
    });

    const previousHealth = state.health;
    const previousBudget = state.budget;
    state.robots = state.robots.filter((robot) => {
      const spec = bonkRobots[robot.type];
      if (robot.hp <= 0) {
        state.budget += spec.reward;
        return false;
      }
      if (robot.position < bonkLanes[robot.lane].length) return true;
      state.health = Math.max(0, state.health - spec.damage);
      return false;
    });
    if (state.health !== previousHealth || state.budget !== previousBudget) renderHud();
    if (state.health <= 0 || (state.spawned === wave.units.length && state.robots.length === 0)) endWave();
  }

  function endWave() {
    const completed = state.wave + 1;
    state.effects = [];
    if (state.health <= 0) {
      state.phase = "loss";
      status.textContent = "Ворота не выдержали. Попробуй распределить бойцов между обоими маршрутами.";
    } else if (completed === bonkWaves.length) {
      state.phase = "win";
      status.textContent = "Все пять волн отбиты. Склад Bonk! в безопасности.";
      tip.textContent = "Чистая работа. Склад цел, банки на месте. Одну оставил тебе.";
      record.wins += 1;
      record.best = Math.max(record.best, state.health);
      saveProfile();
      renderBest();
    } else {
      state.phase = "ready";
      state.wave += 1;
      state.budget += 22;
      status.textContent = `Волна ${completed} отбита. За оборону склада добавлено 22 детали.`;
      tip.textContent = bonkWaves[state.wave].briefing;
    }
    renderControls();
    (state.phase === "ready" ? go : replay).focus({ preventScroll: true });
  }

  function frame(time) {
    if (state.phase !== "active") return;
    const delta = previousTime === undefined ? 0 : Math.min(.075, (time - previousTime) / 1000);
    previousTime = time;
    for (let step = 0; step < pace && state.phase === "active"; step += 1) advanceWave(delta);
    if (state.boostUsed) {
      padButtons.forEach((button, index) => {
        const turret = state.turrets[index];
        button.classList.toggle("is-boosted", Boolean(turret && turret.boostUntil > state.elapsed && state.phase === "active"));
      });
    }
    drawMap();
    if (state.phase === "active") requestId = requestAnimationFrame(frame);
  }

  function queueFrame() {
    previousTime = undefined;
    requestId = requestAnimationFrame(frame);
  }

  boost.addEventListener("click", () => {
    const turret = state.turrets[selected];
    if (state.phase !== "active" || !turret || state.boostUsed) return;
    state.boostUsed = true;
    turret.boostUntil = state.elapsed + 4;
    turret.readyAt = state.elapsed;
    status.textContent = `Боец на площадке ${selected + 1} ускорен на четыре секунды.`;
    renderControls();
    drawMap();
    pause.focus({ preventScroll: true });
  });
  function showPause() {
    if (pause.disabled || pauseDialog.open) return;
    pausedWave = state.phase === "active";
    if (state.phase === "active") {
      cancelAnimationFrame(requestId);
      state.phase = "paused";
      renderControls();
    }
    find(".bonk-music").textContent = musicEnabled() ? "Выключить музыку" : "Включить музыку";
    pauseDialog.showModal();
  }

  pauseDialog.addEventListener("close", () => {
    if (pausedWave && state.phase === "paused" && !disposed) {
      state.phase = "active";
      status.textContent = `Волна ${state.wave + 1} продолжается.`;
      renderControls();
      queueFrame();
    }
    pausedWave = false;
  });
  pause.addEventListener("click", showPause);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !pause.disabled && !pauseDialog.open) {
      event.preventDefault();
      showPause();
    }
  }, { signal: listeners.signal });
  find(".bonk-resume").addEventListener("click", () => pauseDialog.close());
  find(".bonk-restart").addEventListener("click", () => {
    pauseDialog.close();
    startRun();
  });
  find(".bonk-music").addEventListener("click", () => {
    toggleMusic();
    find(".bonk-music").textContent = musicEnabled() ? "Выключить музыку" : "Включить музыку";
  });
  speed.addEventListener("click", () => {
    pace = pace === 1 ? 2 : 1;
    renderControls();
  });
  start.addEventListener("click", startRun);
  replay.addEventListener("click", startRun);
  go.addEventListener("click", startWave);

  function renderBest() {
    const best = find(".bonk-best");
    best.hidden = !record.wins;
    best.textContent = `Рекорд: ${record.best} из ${bonkBaseHealth} прочности ворот`;
  }
  renderBest();
  tip.textContent = "Роботы идут за Bonk! по двум маршрутам. Расставляй бойцов перед каждой волной. Продержимся пять волн — склад наш.";
  start.focus();
  return () => {
    disposed = true;
    listeners.abort();
    cancelAnimationFrame(requestId);
    scene3d?.dispose();
    container.replaceChildren();
  };
}

