import { gameRecord, saveProfile } from "../profile.js";
import { accelerate, advanceFlight, chooseNext, contracts, hazards, laneNames, lanes, launch, newShift, steer, upcoming } from "./model.js";
import { createFlightView } from "./view.js";

const step = 1 / 120;
const leftKeys = new Set(["ArrowLeft", "KeyA"]);
const rightKeys = new Set(["ArrowRight", "KeyD"]);

function stamp(seconds) {
  const time = Math.max(0, seconds);
  return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;
}

export function mountGame(host, options) {
  host.innerHTML = `
    <div class="slurm">
      <header class="slurm-top">
        <button class="slurm-back" type="button">← К календарю</button>
        <span>КОЛА.КЛУБ <b>/</b> ФУТУРАМА</span>
        <button class="slurm-pause" type="button" disabled>Пауза</button>
      </header>
      <main class="slurm-shell">
        <header class="slurm-heading">
          <div><p class="slurm-kicker">Футурама · Slurm</p><h1>Экспресс-доставка Slurm</h1></div>
          <ol class="slurm-stages" aria-label="Контракты">
            ${contracts.map(({ destination }) => `<li>${destination}</li>`).join("")}
          </ol>
        </header>
        <div class="slurm-layout">
          <section class="slurm-board" aria-label="Космический рейс">
            <dl class="slurm-hud">
              <div><dt>Корпус</dt><dd class="slurm-hull"></dd></div>
              <div><dt class="slurm-cargo-label">Груз</dt><dd class="slurm-cargo"></dd></div>
              <div><dt class="slurm-clock-label">Время</dt><dd class="slurm-clock"></dd></div>
              <div><dt>Ускоритель</dt><dd class="slurm-charge"></dd></div>
            </dl>
            <div class="slurm-screen" tabindex="0" aria-label="Космический коридор. Стрелки или A и D для полос, Shift для ускорения">
              <canvas aria-hidden="true"></canvas>
              <p class="slurm-flight-tag"></p>
            </div>
            <div class="slurm-flight-controls" hidden>
              <p class="slurm-warning" role="status" aria-atomic="true"></p>
              <div class="slurm-controls">
                <div class="slurm-lanes" role="group" aria-label="Выбрать полосу">
                  ${lanes.map((lane, i) => `<button type="button" data-lane="${lane}"><span>${laneNames[i]}</span><small></small></button>`).join("")}
                </div>
                <button class="slurm-boost slurm-primary" type="button">Ускорить</button>
              </div>
              <p class="slurm-status" role="status" aria-atomic="true"></p>
            </div>
            <progress class="slurm-progress" aria-label="Расстояние до пункта назначения" max="100" value="0" hidden></progress>
          </section>
          <aside class="slurm-side">
            <div class="slurm-guide">
              <img class="slurm-cat" alt="" width="90" height="100">
              <div><h2>Жуж Фрай</h2><p class="slurm-tip"></p></div>
            </div>
            <section class="slurm-selection" aria-labelledby="slurm-route-title">
              <h2 id="slurm-route-title">Выбери маршрут</h2>
              <div class="slurm-routes"></div>
            </section>
            <dl class="slurm-keys">
              <div><dt>Смена полосы</dt><dd><kbd>A</kbd> <kbd>D</kbd> или стрелки</dd></div>
              <div><dt>Ускорение</dt><dd><kbd>Shift</kbd></dd></div>
            </dl>
            <details class="slurm-rules">
              <summary>Правила полёта</summary>
              <p>Перед препятствием его полоса подсветится. Перелети на свободную. Пираты выбирают цель, когда появляется предупреждение. Аномалии смещают корабль, а в тоннеле он летит быстрее.</p>
              <p>В рейсе есть один заряд ускорения. На телефоне нажимай кнопки полос или свайпай по полю влево и вправо. Повреждения корпуса остаются до конца смены.</p>
            </details>
            <p class="slurm-best" hidden></p>
          </aside>
        </div>
      </main>
      <dialog class="slurm-dialog slurm-pause-dialog" aria-labelledby="slurm-pause-title">
        <h2 id="slurm-pause-title">Пауза</h2>
        <div class="slurm-actions">
          <button type="button" class="slurm-primary slurm-resume">Продолжить</button>
          <button type="button" class="slurm-restart">Начать заново</button>
          <button type="button" class="slurm-music"></button>
          <button type="button" class="slurm-exit">К календарю</button>
        </div>
      </dialog>
      <dialog class="slurm-dialog slurm-report" aria-labelledby="slurm-report-title">
        <p class="slurm-kicker slurm-report-context"></p>
        <h2 id="slurm-report-title"></h2>
        <p class="slurm-report-copy"></p>
        <div class="slurm-actions">
          <button class="slurm-primary slurm-next" type="button"></button>
          <button class="slurm-retry" type="button" hidden>Выбрать маршрут заново</button>
          <button class="slurm-report-exit" type="button">К календарю</button>
        </div>
      </dialog>
    </div>`;

  const get = (selector) => host.querySelector(selector);
  const root = get(".slurm");
  const screen = get(".slurm-screen");
  const pause = get(".slurm-pause");
  const pauseDialog = get(".slurm-pause-dialog");
  const report = get(".slurm-report");
  const charge = get(".slurm-boost");
  const progress = get(".slurm-progress");
  const status = get(".slurm-status");
  const warning = get(".slurm-warning");
  const routeButtons = get(".slurm-routes");
  const next = get(".slurm-next");
  const retry = get(".slurm-retry");
  const lanesUI = [...get(".slurm-lanes").children];
  const stages = [...get(".slurm-stages").children];
  const record = gameRecord("futurama");
  const listeners = new AbortController();
  const narrow = matchMedia("(max-width: 850px)");
  get(".slurm-cat").src = options.portrait;

  let state = newShift();
  let previous;
  let frameId;
  let accumulator = 0;
  let paused = false;
  let swipe;
  let lastHud;
  let lastWarning;
  const view = createFlightView(get(".slurm-screen canvas"), () => view.draw(state));

  function showBest() {
    const best = get(".slurm-best");
    best.hidden = !record.best;
    best.textContent = `Рекорд оплаты: ${record.best}`;
  }

  function paint() {
    const contract = contracts[state.index];
    const temp = Math.ceil(state.heat);
    const seconds = contract.deadline ? Math.ceil(contract.deadline - state.elapsed) : Math.floor(state.elapsed);
    const percent = state.route ? Math.min(100, Math.floor(100 * state.distance / state.route.length)) : 0;
    const snapshot = [state.index, state.hull, state.cargo, contract.heatLimit ? temp : 0, seconds, state.boost, state.boostTimer > 0, percent].join("/");
    if (snapshot !== lastHud) {
      lastHud = snapshot;
      get(".slurm-hull").textContent = `${state.hull}%`;
      get(".slurm-cargo").textContent = contract.heatLimit ? `${temp} / ${contract.heatLimit}%` : `${state.cargo}%`;
      get(".slurm-cargo-label").textContent = contract.heatLimit ? "Нагрев груза" : "Целостность груза";
      get(".slurm-clock").textContent = stamp(seconds);
      get(".slurm-clock-label").textContent = contract.deadline ? "До срока" : "Время рейса";
      get(".slurm-charge").textContent = state.boost ? "Готов" : state.boostTimer > 0 ? "Активен" : "Потрачен";
      get(".slurm-hull").classList.toggle("slurm-critical", state.hull < 33);
      get(".slurm-cargo").classList.toggle("slurm-critical", contract.heatLimit ? temp >= 65 : state.cargo < 76);
      progress.value = percent;
      charge.disabled = !state.boost;
    }

    const hazard = upcoming(state);
    const lane = state.steering;
    const signature = `${hazard?.at ?? 0}/${hazard?.lanes.join(",") ?? ""}/${lane}/${state.tunnel}`;
    if (signature !== lastWarning) {
      lastWarning = signature;
      const notice = hazard
        ? `${hazards[hazard.kind].name}. Обойди ${hazard.lanes.length === 1 ? "полосу" : "полосы"} с красной отметкой.`
        : "Впереди свободно.";
      if (warning.textContent !== notice) warning.textContent = notice;
      warning.classList.toggle("slurm-alert", Boolean(hazard));
      lanesUI.forEach((button, index) => {
        const blocked = Boolean(hazard?.lanes.includes(lanes[index]));
        button.classList.toggle("slurm-obstacle", blocked);
        button.setAttribute("aria-pressed", String(lane === lanes[index]));
        button.querySelector("small").textContent = blocked ? "Занята" : "Свободна";
      });
    }
    view.draw(state);
  }

  function briefing() {
    const contract = contracts[state.index];
    root.dataset.phase = "route";
    get(".slurm-selection").hidden = false;
    get(".slurm-flight-controls").hidden = true;
    progress.hidden = true;
    pause.disabled = true;
    get(".slurm-flight-tag").textContent = contract.destination;
    get(".slurm-tip").textContent = `${contract.cargo}. ${contract.rule}`;
    stages.forEach((item, index) => {
      if (state.index === index) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
      item.classList.toggle("slurm-past", index < state.index);
    });
    routeButtons.replaceChildren(...contract.routes.map((route, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.route = index;
      button.innerHTML = `<strong>${route.name}</strong><span>${route.risk} · около ${Math.round(route.length / 133)} с</span><small>${route.briefing}</small>`;
      button.addEventListener("click", () => startFlight(index));
      return button;
    }));
    paint();
    routeButtons.firstElementChild.focus({ preventScroll: true });
  }

  function startFlight(index) {
    if (!launch(state, index)) return;
    if (state.attempts === 1) {
      record.launches += 1;
      saveProfile();
    }
    root.dataset.phase = "flight";
    get(".slurm-selection").hidden = true;
    get(".slurm-flight-controls").hidden = false;
    pause.disabled = progress.hidden = false;
    get(".slurm-flight-tag").textContent = state.route.name;
    status.textContent = "Рейс начался.";
    screen.focus({ preventScroll: true });
    if (narrow.matches) screen.scrollIntoView({ block: "nearest" });
    paint();
    resumeFrames();
  }

  function showReport(final = false) {
    root.dataset.phase = "report";
    pause.disabled = true;
    const end = state.index === contracts.length - 1 || state.hull === 0;
    const { destination, heatLimit } = contracts[state.index];
    const arrived = state.result;
    if (final) {
      state.phase = "done";
      if (state.delivered === contracts.length) record.wins += 1;
      record.best = Math.max(record.best, state.earnings);
      saveProfile();
      showBest();
    }
    get(".slurm-report-context").textContent = final ? "Итог смены" : destination;
    get("#slurm-report-title").textContent = final
      ? state.delivered === contracts.length ? "Все доставки выполнены" : "Смена завершена"
      : arrived.success ? "Груз принят" : "Рейс сорван";
    get(".slurm-report-copy").textContent = final
      ? `Доставлено ${state.delivered} / 3 · Корпус ${state.hull}% · Столкновения ${state.collisions} · Время ${stamp(Math.ceil(state.time))} · Оплата ${state.earnings} · Рекорд ${record.best}`
      : `${arrived.reason ? arrived.reason + " " : ""}Время ${stamp(Math.ceil(arrived.time))} · Груз ${arrived.cargo}%${heatLimit ? ` · Нагрев ${Math.ceil(arrived.heat)}%` : ""} · Корпус ${state.hull}% · Оплата ${arrived.earnings}`;
    next.textContent = final ? "Сыграть ещё раз" : end ? "Итог смены" : "Следующий контракт";
    retry.hidden = final || arrived.success || state.hull === 0;
    if (!report.open) report.showModal();
  }

  function frame(time) {
    if (paused || state.phase !== "flight") return;
    accumulator += previous === undefined ? 0 : Math.min(.09, (time - previous) / 1000);
    previous = time;
    while (accumulator + 1e-8 >= step && state.phase === "flight") {
      accumulator -= step;
      for (const event of advanceFlight(state, step)) {
        if (event === "hit") status.textContent = "Удар. Проверь корпус и состояние партии.";
        if (event === "gravity") status.textContent = "Аномалия сместила корабль на соседнюю полосу.";
        if (event === "clear") status.textContent = "Препятствие позади.";
        if (event === "report") showReport();
      }
    }
    paint();
    if (state.phase === "flight") frameId = requestAnimationFrame(frame);
  }

  function resumeFrames() {
    previous = undefined;
    accumulator = 0;
    frameId = requestAnimationFrame(frame);
  }

  function useBoost() {
    if (!paused && accelerate(state)) {
      status.textContent = "Ускоритель включён.";
      paint();
    }
  }

  function shiftLane(change) {
    if (!paused) steer(state, Math.max(-1, Math.min(1, state.steering + change)));
  }

  function pauseGame() {
    if (state.phase !== "flight" || paused) return;
    cancelAnimationFrame(frameId);
    paused = true;
    swipe = undefined;
    get(".slurm-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
    pauseDialog.showModal();
  }

  pause.addEventListener("click", pauseGame);
  get(".slurm-resume").addEventListener("click", () => pauseDialog.close());
  pauseDialog.addEventListener("close", () => {
    if (!paused) return;
    paused = false;
    screen.focus({ preventScroll: true });
    resumeFrames();
  });
  get(".slurm-restart").addEventListener("click", () => {
    paused = false;
    pauseDialog.close();
    state = newShift();
    briefing();
  });
  get(".slurm-music").addEventListener("click", () => {
    options.toggleMusic();
    get(".slurm-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
  });
  next.addEventListener("click", () => {
    if (state.phase === "done") {
      report.close();
      state = newShift();
      briefing();
    } else if (chooseNext(state)) {
      report.close();
      briefing();
    } else {
      showReport(true);
    }
  });
  retry.addEventListener("click", () => {
    if (!chooseNext(state, true)) return;
    report.close();
    briefing();
  });
  report.addEventListener("cancel", (event) => event.preventDefault());
  for (const selector of [".slurm-back", ".slurm-exit", ".slurm-report-exit"]) {
    get(selector).addEventListener("click", () => {
      if (state.phase === "report" && (state.index === contracts.length - 1 || state.hull === 0)) showReport(true);
      options.leave();
    });
  }
  document.addEventListener("keydown", (event) => {
    if (state.phase !== "flight" || paused) return;
    if (event.key === "Escape") {
      event.preventDefault();
      pauseGame();
      return;
    }
    if (event.repeat || event.target.closest?.("button,summary,input")) return;
    if (leftKeys.has(event.code) || rightKeys.has(event.code)) {
      event.preventDefault();
      shiftLane(leftKeys.has(event.code) ? -1 : 1);
    } else if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
      event.preventDefault();
      useBoost();
    }
  }, { signal: listeners.signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseGame();
  }, { signal: listeners.signal });
  charge.addEventListener("click", () => {
    useBoost();
    screen.focus({ preventScroll: true });
  });
  lanesUI.forEach((button) => button.addEventListener("click", () => {
    if (!paused) steer(state, Number(button.dataset.lane));
    screen.focus({ preventScroll: true });
  }));
  screen.addEventListener("pointerdown", (event) => {
    if (state.phase !== "flight" || paused || event.pointerType !== "touch") return;
    swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
    screen.setPointerCapture(event.pointerId);
  });
  screen.addEventListener("pointerup", (event) => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = undefined;
    if (Math.abs(dx) >= 27 && Math.abs(dx) > Math.abs(dy) * 1.15) shiftLane(Math.sign(dx));
  });
  screen.addEventListener("pointercancel", () => { swipe = undefined; });
  showBest();
  briefing();
  return () => {
    cancelAnimationFrame(frameId);
    listeners.abort();
    view.dispose();
    host.replaceChildren();
  };
}
