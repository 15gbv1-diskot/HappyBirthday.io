import { gameRecord, saveProfile } from "../profile.js";
import { beginEscape, contracts, escapeDuration, newDrive, startContract, tickDrive } from "./model.js";
import { createCityView } from "./view.js";

const fixedStep = 1 / 120;
const bindings = new Map([
  ["KeyA", "left"], ["ArrowLeft", "left"], ["KeyD", "right"], ["ArrowRight", "right"],
  ["KeyW", "gas"], ["ArrowUp", "gas"], ["KeyS", "brake"], ["ArrowDown", "brake"],
  ["Space", "handbrake"], ["ShiftLeft", "nitro"], ["ShiftRight", "nitro"],
]);

function stamp(seconds) {
  const time = Math.max(0, seconds);
  return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;
}

export function mountGame(host, options) {
  host.innerHTML = `
    <div class="ecola">
      <header class="ecola-top">
        <button class="ecola-back" type="button">← К календарю</button>
        <span>КОЛА.КЛУБ <b>/</b> GRAND THEFT AUTO VI</span>
        <button class="ecola-pause" type="button" disabled>Пауза</button>
      </header>
      <main class="ecola-shell">
        <div class="ecola-heading">
          <div><p class="ecola-kicker">Grand Theft Auto VI · eCola</p><h1>Горячая доставка eCola</h1></div>
          <div class="ecola-wanted"><span>Розыск</span><strong aria-hidden="true"></strong></div>
        </div>
        <div class="ecola-layout">
          <section class="ecola-board" aria-label="Маршрут доставки">
            <dl class="ecola-hud">
              <div><dt>Машина</dt><dd class="ecola-health"></dd></div>
              <div><dt>Груз</dt><dd class="ecola-cargo"></dd></div>
              <div><dt>Нитро</dt><dd class="ecola-nitro"></dd></div>
              <div><dt class="ecola-clock-label">До дедлайна</dt><dd class="ecola-clock"></dd></div>
              <div><dt>Доставки</dt><dd class="ecola-orders"></dd></div>
            </dl>
            <div class="ecola-screen" tabindex="0" aria-label="Игровое поле. WASD или стрелки. Пробел для ручника, Shift для нитро">
              <canvas class="ecola-city" aria-hidden="true"></canvas>
              <div class="ecola-radar">
                <canvas width="224" height="153" role="img" aria-label="Мини-карта. Кремовый указатель — машина. Зелёный — заказ. Красные точки — патрули"></canvas>
              </div>
              <div class="ecola-brief">
                <div>
                  <p class="ecola-kicker ecola-counter"></p>
                  <h2 class="ecola-address"></h2>
                  <p class="ecola-mission"></p>
                  <button class="ecola-primary ecola-go" type="button">Выехать</button>
                </div>
              </div>
            </div>
            <div class="ecola-touch" role="group" aria-label="Сенсорное управление">
              <div>
                <button type="button" data-action="left" aria-label="Повернуть влево">←</button>
                <button type="button" data-action="right" aria-label="Повернуть вправо">→</button>
              </div>
              <div>
                <button type="button" data-action="brake">Тормоз</button>
                <button type="button" class="ecola-boost" data-action="nitro">Нитро</button>
              </div>
            </div>
            <p class="ecola-status" role="status" aria-atomic="true"></p>
          </section>
          <aside class="ecola-side">
            <div class="ecola-guide">
              <img class="ecola-cat" alt="" width="90" height="100">
              <div><h2>Жужик Жуваль</h2><p class="ecola-tip"></p></div>
            </div>
            <dl class="ecola-keys">
              <div><dt>Движение</dt><dd><kbd>WASD</kbd> или стрелки</dd></div>
              <div><dt>Ручник</dt><dd><kbd>Пробел</kbd></dd></div>
              <div><dt>Нитро</dt><dd><kbd>Shift</kbd></dd></div>
            </dl>
            <details class="ecola-rules">
              <summary>Как сдать заказ</summary>
              <p>На мини-карте кремовая точка — твоя машина, зелёная — адрес. Замедлись до остановки в зелёном круге. Сильные удары повреждают и машину, и ящик.</p>
              <p>На телефоне машина набирает скорость сама. Удерживай «Тормоз», чтобы замедлиться и затем сдать назад. Парковки дают короткий путь между улицами.</p>
            </details>
            <p class="ecola-best" hidden></p>
          </aside>
        </div>
      </main>
      <dialog class="ecola-dialog ecola-pause-dialog" aria-labelledby="ecola-pause-title">
        <h2 id="ecola-pause-title">Пауза</h2>
        <div class="ecola-actions">
          <button type="button" class="ecola-resume ecola-primary">Продолжить</button>
          <button type="button" class="ecola-restart">Начать заново</button>
          <button type="button" class="ecola-music"></button>
          <button type="button" class="ecola-exit">К календарю</button>
        </div>
      </dialog>
      <dialog class="ecola-dialog ecola-report" aria-labelledby="ecola-report-title">
        <p class="ecola-kicker ecola-report-context"></p>
        <h2 id="ecola-report-title"></h2>
        <p class="ecola-report-copy"></p>
        <div class="ecola-actions">
          <button class="ecola-primary ecola-next" type="button"></button>
          <button class="ecola-escape" type="button" hidden>Бонусная погоня</button>
          <button class="ecola-report-exit" type="button">К календарю</button>
        </div>
      </dialog>
    </div>`;

  const get = (selector) => host.querySelector(selector);
  const root = get(".ecola");
  const screen = get(".ecola-screen");
  const status = get(".ecola-status");
  const pause = get(".ecola-pause");
  const pauseDialog = get(".ecola-pause-dialog");
  const report = get(".ecola-report");
  const next = get(".ecola-next");
  const escape = get(".ecola-escape");
  const record = gameRecord("gta6");
  const controls = new Map();
  const mobile = matchMedia("(any-pointer: coarse)");
  const listeners = new AbortController();
  get(".ecola-cat").src = options.portrait;

  let state = newDrive();
  let lastTime;
  let frameId;
  let accum = 0;
  let paused = false;
  let auto = mobile.matches;
  let display;
  let reported = false;
  const view = createCityView(get(".ecola-city"), get(".ecola-radar canvas"), () => view.draw(state));

  function showBest() {
    const best = get(".ecola-best");
    best.hidden = !record.best;
    best.textContent = `Рекорд оплаты: ${record.best}`;
  }

  function paintHud() {
    const bonus = state.phase === "escape";
    const order = contracts[state.index];
    const count = bonus ? 4 : state.index + 1;
    const time = bonus ? Math.ceil(escapeDuration - state.age)
      : order.limit ? Math.ceil(order.limit - state.age) : Math.floor(state.age);
    const snapshot = [bonus, state.index, time, state.health, state.cargo, Math.ceil(state.nitro * 10), state.delivered].join("/");
    if (snapshot === display) return;
    display = snapshot;
    get(".ecola-health").textContent = `${state.health}%`;
    get(".ecola-cargo").textContent = bonus ? "—" : `${state.cargo}%`;
    get(".ecola-nitro").textContent = `${Math.ceil(state.nitro * 10) * 10}%`;
    get(".ecola-clock").textContent = stamp(time);
    get(".ecola-clock-label").textContent = bonus ? "До бонуса" : order.limit ? "До дедлайна" : "Время заказа";
    get(".ecola-orders").textContent = `${state.delivered} / 3`;
    get(".ecola-wanted strong").textContent = "★".repeat(count) + "☆".repeat(4 - count);
    get(".ecola-wanted").setAttribute("aria-label", `Розыск — ${count} из 4`);
    get(".ecola-health").classList.toggle("ecola-alert", state.health < 36);
    get(".ecola-cargo").classList.toggle("ecola-alert", state.cargo < 66 && !bonus);
    get(".ecola-boost").disabled = state.nitro <= 0;
  }

  function briefing() {
    const order = contracts[state.index];
    get(".ecola-address").textContent = order.address;
    get(".ecola-counter").textContent = `Заказ ${state.index + 1} из ${contracts.length}`;
    get(".ecola-mission").textContent = order.rule;
    get(".ecola-tip").textContent = order.rule;
    get(".ecola-brief").hidden = false;
    status.textContent = "";
    delete root.dataset.driving;
    pause.disabled = true;
    paintHud();
    view.draw(state);
    get(".ecola-go").focus({ preventScroll: true });
  }

  function reset() {
    controls.clear();
    state = newDrive();
    reported = false;
    display = undefined;
    briefing();
  }

  function resumeFrames() {
    lastTime = undefined;
    accum = 0;
    frameId = requestAnimationFrame(frame);
  }

  function roll() {
    get(".ecola-brief").hidden = true;
    root.dataset.driving = "";
    pause.disabled = false;
    screen.focus({ preventScroll: true });
    status.textContent = state.phase === "escape" ? "Продержись до конца бонусной погони." : "Езжай к зелёному кругу на мини-карте.";
    resumeFrames();
  }

  function showReport(final) {
    controls.clear();
    delete root.dataset.driving;
    pause.disabled = true;
    const last = state.index === contracts.length - 1;
    const all = state.delivered === contracts.length;
    const canEscape = !final && last && all && state.health > 0;
    if (final) {
      state.phase = "done";
      if (!reported) {
        reported = true;
        if (all) record.wins += 1;
        record.best = Math.max(record.best, state.cash);
        saveProfile();
        showBest();
      }
    }

    get(".ecola-report-context").textContent = final ? "Итог смены" : `Заказ ${state.index + 1} из ${contracts.length}`;
    get("#ecola-report-title").textContent = final ? (all ? "Все заказы доставлены" : "Смена завершена") : state.outcome;
    get(".ecola-report-copy").textContent = final
      ? `${state.outcome} Доставки ${state.delivered} / 3 · Машина ${state.health}% · Оплата ${state.cash} · Рекорд ${record.best}`
      : `${contracts[state.index].address}. За заказ: ${state.payment} · Груз ${state.cargo}% · Машина ${state.health}%`;
    next.textContent = final ? "Сыграть ещё раз" : last ? "Завершить смену" : "Следующий заказ";
    escape.hidden = !canEscape;
    if (!report.open) report.showModal();
  }

  function frame(time) {
    if (paused || (state.phase !== "drive" && state.phase !== "escape")) return;
    accum += lastTime === undefined ? 0 : Math.min(.09, (time - lastTime) / 1000);
    lastTime = time;
    const actions = [...controls.values()];
    const input = {
      steer: Number(actions.includes("right")) - Number(actions.includes("left")),
      throttle: actions.includes("brake") ? -1 : Number(actions.includes("gas")),
      handbrake: actions.includes("handbrake"), nitro: actions.includes("nitro"), auto,
    };
    while (accum + 1e-8 >= fixedStep && (state.phase === "drive" || state.phase === "escape")) {
      accum -= fixedStep;
      const waiting = state.waiting;
      for (const event of tickDrive(state, input, fixedStep)) {
        if (event === "impact") status.textContent = "Удар. Проверь машину и целостность ящика.";
        if (event === "cone") status.textContent = "Конус сбит. Машина потеряла немного скорости и прочности.";
        if (event === "roadblock") status.textContent = "Блокпост выставлен. Он отмечен на мини-карте.";
        if (event === "delivery") showReport(false);
        if (event === "done") showReport(true);
      }
      if (!waiting && state.waiting) status.textContent = "Патруль рядом с точкой. Пока передачу не примут.";
    }
    paintHud();
    view.draw(state);
    if (state.phase === "drive" || state.phase === "escape") frameId = requestAnimationFrame(frame);
  }

  function pauseGame() {
    if (pause.disabled || paused || report.open) return;
    paused = true;
    controls.clear();
    cancelAnimationFrame(frameId);
    get(".ecola-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
    pauseDialog.showModal();
  }

  get(".ecola-go").addEventListener("click", () => {
    if (state.phase !== "brief") return;
    if (state.index === 0) {
      record.launches += 1;
      saveProfile();
    }
    state.phase = "drive";
    roll();
  });
  pause.addEventListener("click", pauseGame);
  pauseDialog.addEventListener("close", () => {
    if (!paused) return;
    paused = false;
    screen.focus({ preventScroll: true });
    resumeFrames();
  });
  get(".ecola-resume").addEventListener("click", () => pauseDialog.close());
  get(".ecola-restart").addEventListener("click", () => {
    paused = false;
    pauseDialog.close();
    reset();
  });
  get(".ecola-music").addEventListener("click", () => {
    options.toggleMusic();
    get(".ecola-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
  });
  next.addEventListener("click", () => {
    if (state.phase === "done") {
      report.close();
      reset();
    } else if (state.index === contracts.length - 1) {
      showReport(true);
    } else {
      report.close();
      startContract(state);
      briefing();
    }
  });
  escape.addEventListener("click", () => {
    report.close();
    beginEscape(state);
    get(".ecola-tip").textContent = "Три заказа за спиной. Теперь переживи дополнительную погоню и получи бонус.";
    roll();
  });
  report.addEventListener("cancel", (event) => event.preventDefault());
  for (const selector of [".ecola-back", ".ecola-exit", ".ecola-report-exit"]) {
    get(selector).addEventListener("click", () => {
      if (!reported && (state.phase === "between" || state.phase === "escape") && state.delivered === contracts.length) showReport(true);
      options.leave();
    });
  }

  function racing() {
    return !paused && (state.phase === "drive" || state.phase === "escape");
  }

  document.addEventListener("keydown", (event) => {
    if (!racing()) return;
    if (event.key === "Escape") {
      event.preventDefault();
      pauseGame();
    }
    if (event.target.closest?.("button,summary,input")) return;
    const action = bindings.get(event.code);
    if (!action) return;
    event.preventDefault();
    auto = false;
    controls.set(event.code, action);
  }, { signal: listeners.signal });
  document.addEventListener("keyup", (event) => controls.delete(event.code), { signal: listeners.signal });
  window.addEventListener("blur", () => controls.clear(), { signal: listeners.signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && racing()) pauseGame();
  }, { signal: listeners.signal });

  for (const control of get(".ecola-touch").querySelectorAll("[data-action]")) {
    control.addEventListener("pointerdown", (event) => {
      if (!racing()) return;
      event.preventDefault();
      auto = true;
      control.setPointerCapture(event.pointerId);
      controls.set(event.pointerId, control.dataset.action);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      control.addEventListener(type, (event) => controls.delete(event.pointerId));
    }
  }

  showBest();
  briefing();
  return () => {
    cancelAnimationFrame(frameId);
    listeners.abort();
    view.dispose();
    host.replaceChildren();
  };
}
