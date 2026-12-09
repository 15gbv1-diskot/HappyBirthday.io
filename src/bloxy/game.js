import { gameRecord, saveProfile } from "../profile.js";
import { levels, newRun, runResult, starFalls, starTime, tick } from "./model.js";
import { createView } from "./render.js";

const fixedStep = 1 / 120;
const keyActions = new Map([
  ["ArrowLeft", "left"], ["KeyA", "left"], ["ArrowRight", "right"], ["KeyD", "right"],
  ["Space", "jump"], ["ArrowUp", "jump"], ["KeyW", "jump"], ["ShiftLeft", "boost"], ["ShiftRight", "boost"],
]);
const sensitivityLevels = { soft: .9, normal: 1, sharp: 1.1 };

function stamp(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function mountGame(host, options) {
  host.innerHTML = `
    <div class="bloxy">
      <header class="bloxy-top">
        <button class="bloxy-back" type="button">← К календарю</button>
        <span>КОЛА.КЛУБ <b>/</b> ROBLOX</span>
        <button class="bloxy-pause" type="button" disabled>Пауза</button>
      </header>
      <main class="bloxy-shell">
        <header class="bloxy-heading">
          <div><p class="bloxy-kicker">Roblox · Bloxy Cola</p><h1>Конвейер Bloxy Cola</h1></div>
          <ol class="bloxy-stages" aria-label="Участки завода">${levels.map(({ name }) => `<li>${name}</li>`).join("")}</ol>
        </header>
        <div class="bloxy-layout">
          <section class="bloxy-game" aria-label="Конвейер завода">
            <dl class="bloxy-hud">
              <div><dt>Банки</dt><dd class="bloxy-cans">0 / 3</dd></div>
              <div><dt>Падения</dt><dd class="bloxy-falls">0</dd></div>
              <div><dt>Время</dt><dd class="bloxy-time">0:00</dd></div>
              <div><dt>Усиленный прыжок</dt><dd class="bloxy-charge">Готов</dd></div>
            </dl>
            <div class="bloxy-screen" tabindex="0" aria-label="Игровое поле. A и D или стрелки для движения, пробел для прыжка, Shift для усиления">
              <canvas aria-hidden="true"></canvas>
              <div class="bloxy-intro">
                <h2>До линии розлива</h2>
                <p>Пройди три участка. На каждом можно найти банку и один раз усилить прыжок.</p>
                <button class="bloxy-primary bloxy-start" type="button">На конвейер</button>
              </div>
            </div>
            <div class="bloxy-touch" role="group" aria-label="Сенсорное управление">
              <div class="bloxy-touch-move">
                <button type="button" data-action="left" aria-label="Влево">←</button>
                <button type="button" data-action="right" aria-label="Вправо">→</button>
              </div>
              <div class="bloxy-touch-jump">
                <button type="button" data-action="jump">Прыжок</button>
                <button class="bloxy-boost" type="button" data-action="boost">Bloxy Cola</button>
              </div>
            </div>
            <p class="bloxy-status" role="status" aria-atomic="true"></p>
          </section>
          <aside class="bloxy-aside">
            <div class="bloxy-guide">
              <img class="bloxy-cat" alt="" width="90" height="100">
              <div><h2>Жублокс</h2><p class="bloxy-tip">Дойди до флажка в конце каждого участка. Если сорвёшься, вернёшься к началу этого участка.</p></div>
            </div>
            <dl class="bloxy-keys">
              <div><dt>Движение</dt><dd><kbd>A</kbd> <kbd>D</kbd> или <kbd>←</kbd> <kbd>→</kbd></dd></div>
              <div><dt>Прыжок</dt><dd><kbd>Пробел</kbd></dd></div>
              <div><dt>Усиление</dt><dd><kbd>Shift</kbd></dd></div>
            </dl>
            <details class="bloxy-help">
              <summary>Как получить три звезды</summary>
              <p>Дойди до розлива, собери три банки и уложись в ${stamp(starTime)} с максимум ${starFalls} падениями. Собранные банки сохраняются при падении, а заряд усиления восстанавливается.</p>
            </details>
            <p class="bloxy-best" hidden></p>
          </aside>
        </div>
      </main>
      <dialog class="bloxy-dialog bloxy-pause-dialog" aria-labelledby="bloxy-pause-title">
        <h2 id="bloxy-pause-title">Пауза</h2>
        <label class="bloxy-setting">Чувствительность движения
          <select class="bloxy-sensitivity">
            <option value="soft">Плавно</option>
            <option value="normal" selected>Обычно</option>
            <option value="sharp">Быстро</option>
          </select>
        </label>
        <label class="bloxy-setting">Кнопки на экране
          <select class="bloxy-virtual">
            <option value="auto" selected>Авто</option>
            <option value="shown">Показывать</option>
            <option value="hidden">Скрывать</option>
          </select>
        </label>
        <div class="bloxy-actions">
          <button type="button" class="bloxy-primary bloxy-resume">Продолжить</button>
          <button type="button" class="bloxy-restart">Начать заново</button>
          <button type="button" class="bloxy-music"></button>
          <button type="button" class="bloxy-exit">К календарю</button>
        </div>
      </dialog>
      <dialog class="bloxy-dialog bloxy-result" aria-labelledby="bloxy-result-title">
        <p class="bloxy-kicker">Линия розлива</p>
        <h2 id="bloxy-result-title">Конвейер пройден!</h2>
        <p class="bloxy-stars"></p>
        <p class="bloxy-score"></p>
        <div class="bloxy-actions">
          <button type="button" class="bloxy-primary bloxy-replay">Сыграть ещё раз</button>
          <button type="button" class="bloxy-result-exit">К календарю</button>
        </div>
      </dialog>
    </div>`;

  const get = (selector) => host.querySelector(selector);
  const root = get(".bloxy");
  const canvas = get(".bloxy-screen canvas");
  const screen = get(".bloxy-screen");
  const pause = get(".bloxy-pause");
  const pauseDialog = get(".bloxy-pause-dialog");
  const result = get(".bloxy-result");
  const status = get(".bloxy-status");
  const charge = get(".bloxy-boost");
  const stages = [...get(".bloxy-stages").children];
  const record = gameRecord("roblox");
  const listeners = new AbortController();
  const pointerKeys = new Map();
  const movement = new Map();
  get(".bloxy-cat").src = options.portrait;

  let run = newRun();
  let sensitivity = 1;
  let phase = "intro";
  let frameId;
  let lastTime;
  let accumulator = 0;
  let jump = false;
  let boost = false;
  let boostUntil = 0;
  let display = "";
  const view = createView(canvas, () => {
    view.draw(run, boostUntil);
    if (run.done) view.celebrate();
  });

  function showBest() {
    const best = get(".bloxy-best");
    best.hidden = !record.wins;
    best.textContent = `Рекорд: ${record.best} очков`;
  }

  function checkpoint() {
    stages.forEach((stage, index) => {
      if (run.section === index) stage.setAttribute("aria-current", "step");
      else stage.removeAttribute("aria-current");
      stage.classList.toggle("bloxy-done", index < run.section);
    });
    get(".bloxy-tip").textContent = levels[run.section].instruction;
  }

  function updateHud() {
    const age = Math.floor(run.time);
    const now = [age, run.collected.size, run.falls, run.boost].join("/");
    if (now === display) return;
    display = now;
    get(".bloxy-time").textContent = stamp(age);
    get(".bloxy-cans").textContent = `${run.collected.size} / ${levels.length}`;
    get(".bloxy-falls").textContent = run.falls;
    get(".bloxy-charge").textContent = run.boost ? "Готов" : "Потрачен";
    charge.disabled = !run.boost;
  }

  function clearInput() {
    movement.clear();
    pointerKeys.clear();
    jump = boost = false;
  }

  function press(id, action) {
    if (phase !== "play") return;
    if (action === "jump") jump = true;
    else if (action === "boost") boost = true;
    else movement.set(id, action);
  }

  function win() {
    phase = "win";
    pause.disabled = true;
    clearInput();
    const tally = runResult(run);
    record.wins += 1;
    record.best = Math.max(record.best, tally.score);
    saveProfile();
    showBest();
    get(".bloxy-tip").textContent = "Мы у линии розлива! Теперь можно открыть банку.";
    const stars = get(".bloxy-stars");
    stars.textContent = "★".repeat(tally.stars) + "☆".repeat(3 - tally.stars);
    stars.setAttribute("aria-label", `Звёзды: ${tally.stars} из 3`);
    get(".bloxy-score").textContent = `Время ${stamp(tally.seconds)} · Банки ${tally.cans} / 3 · Падения ${run.falls} · Очки ${tally.score} · Рекорд ${record.best}`;
    result.showModal();
  }

  function frame(time) {
    if (phase !== "play") return;
    accumulator += lastTime === undefined ? 0 : Math.min(.09, (time - lastTime) / 1000);
    lastTime = time;
    const actions = [...movement.values()];
    const axis = Number(actions.includes("right")) - Number(actions.includes("left"));
    while (accumulator + 1e-8 >= fixedStep && phase === "play") {
      accumulator -= fixedStep;
      const events = tick(run, { axis, jump, boost, sensitivity }, fixedStep);
      jump = boost = false;
      for (const event of events) {
        switch (event) {
          case "boost":
            boostUntil = run.time + .28;
            status.textContent = "Bloxy Cola усилила прыжок.";
            break;
          case "fall":
            boostUntil = 0;
            status.textContent = "Возврат к флажку. Заряд восстановлен.";
            accumulator = 0;
            break;
          case "checkpoint":
            boostUntil = 0;
            checkpoint();
            status.textContent = `Контрольная точка. ${levels[run.section].name}.`;
            accumulator = 0;
            break;
          case "can":
            status.textContent = `Банка найдена. Собрано ${run.collected.size} из ${levels.length}.`;
            break;
          case "switch":
            status.textContent = "Кнопка нажата. Ворота открыты.";
            break;
          case "win":
            win();
            break;
          default:
            break;
        }
      }
    }
    view.draw(run, boostUntil);
    updateHud();
    if (phase === "play") frameId = requestAnimationFrame(frame);
    else if (phase === "win") view.celebrate();
  }

  function resumeFrames() {
    lastTime = undefined;
    accumulator = 0;
    frameId = requestAnimationFrame(frame);
  }

  function startRun() {
    run = newRun();
    phase = "play";
    boostUntil = 0;
    clearInput();
    checkpoint();
    updateHud();
    record.launches += 1;
    saveProfile();
    root.dataset.playing = "";
    get(".bloxy-intro").hidden = true;
    pause.disabled = false;
    status.textContent = "Контрольная точка. Линия подачи.";
    screen.focus({ preventScroll: true });
    resumeFrames();
  }

  function showPause() {
    if (phase !== "play") return;
    phase = "paused";
    cancelAnimationFrame(frameId);
    clearInput();
    get(".bloxy-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
    pauseDialog.showModal();
  }

  get(".bloxy-start").addEventListener("click", startRun);
  pause.addEventListener("click", showPause);
  get(".bloxy-resume").addEventListener("click", () => pauseDialog.close());
  pauseDialog.addEventListener("close", () => {
    if (phase !== "paused") return;
    phase = "play";
    screen.focus({ preventScroll: true });
    resumeFrames();
  });
  get(".bloxy-restart").addEventListener("click", () => {
    pauseDialog.close();
    startRun();
  });
  get(".bloxy-replay").addEventListener("click", () => {
    result.close();
    startRun();
  });
  result.addEventListener("cancel", (event) => event.preventDefault());
  get(".bloxy-music").addEventListener("click", () => {
    options.toggleMusic();
    get(".bloxy-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
  });
  get(".bloxy-sensitivity").addEventListener("change", (event) => {
    sensitivity = sensitivityLevels[event.target.value];
  });
  get(".bloxy-virtual").addEventListener("change", (event) => {
    root.dataset.controls = event.target.value;
  });
  for (const selector of [".bloxy-back", ".bloxy-exit", ".bloxy-result-exit"]) {
    get(selector).addEventListener("click", options.leave);
  }

  document.addEventListener("keydown", (event) => {
    if (phase !== "play") return;
    if (event.key === "Escape") {
      event.preventDefault();
      showPause();
      return;
    }
    if (event.target.closest?.("button,select,summary,input")) return;
    const action = keyActions.get(event.code);
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) press(event.code, action);
  }, { signal: listeners.signal });
  document.addEventListener("keyup", (event) => movement.delete(event.code), { signal: listeners.signal });
  window.addEventListener("blur", clearInput, { signal: listeners.signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && phase === "play") showPause();
  }, { signal: listeners.signal });

  for (const control of get(".bloxy-touch").querySelectorAll("[data-action]")) {
    control.addEventListener("pointerdown", (event) => {
      if (phase !== "play") return;
      event.preventDefault();
      const id = `finger-${event.pointerId}`;
      pointerKeys.set(event.pointerId, id);
      control.setPointerCapture(event.pointerId);
      press(id, control.dataset.action);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      control.addEventListener(type, (event) => {
        movement.delete(pointerKeys.get(event.pointerId));
        pointerKeys.delete(event.pointerId);
      });
    }
  }
  showBest();
  get(".bloxy-start").focus({ preventScroll: true });
  return () => {
    cancelAnimationFrame(frameId);
    listeners.abort();
    view.dispose();
    host.replaceChildren();
  };
}
