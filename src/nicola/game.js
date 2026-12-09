import { adjacent, cellCount, levels, newCircuit, stepCircuit } from "./model.js";
import { gameRecord, saveProfile } from "../profile.js";

const tiles = {
  S: ["ВХОД", "Вход"], E: ["ВЫХОД", "Выход"], "#": ["×", "Стена"], ".": ["·", "Пустая клетка"],
  N: ["N", "Символ N"], I: ["I", "Символ I"], H: ["♥", "Сердце"], n: ["N", "Шифрованная N"],
  "!": ["ICE", "Узел трассировки"], R: ["RAM", "Дополнительный ход"], k: ["КЛЮЧ", "Ключ к шифрованной N"],
  d: ["α", "Начало Daemon"], D: ["β", "Сброс трассировки"],
};
const keys = {
  arrowup: [-1, 0], w: [-1, 0], ц: [-1, 0], arrowdown: [1, 0], s: [1, 0], ы: [1, 0],
  arrowleft: [0, -1], a: [0, -1], ф: [0, -1], arrowright: [0, 1], d: [0, 1], в: [0, 1],
};
const feedback = {
  distance: "Шаг возможен только на соседнюю клетку.",
  wall: "Тут стена. Обойди её.",
  locked: "Выход закрыт. Собери всю последовательность.",
  ice: "ICE заметил сигнал. Трассировка +2.",
  encrypted: "Этот символ ждёт ключ. Шаг засчитан, символ пока закрыт.",
  ram: "RAM возвращает один ход.",
  key: "Ключ получен. Шифрованную N можно активировать.",
  daemonStart: "Daemon запущен. Доберись до β, чтобы сбросить тревогу.",
  daemonEnd: "Daemon завершён. Трассировка сброшена.",
};

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function mountGame(host, options) {
  host.innerHTML = `
    <div class="net">
      <header class="net-top">
        <button class="net-back" type="button">← К календарю</button>
        <span>КОЛА.КЛУБ <b>/</b> CYBERPUNK 2077</span>
        <button class="net-pause" type="button" disabled>Пауза</button>
      </header>
      <main class="net-shell">
        <div class="net-heading">
          <div><p class="net-kicker">Терминал NiCola</p><h1>Доступ к NiCola</h1></div>
          <ol class="net-stages" aria-label="Контуры">${levels.map(({ name }) => `<li>${name}</li>`).join("")}</ol>
        </div>
        <div class="net-layout">
          <section class="net-console" aria-label="Терминал автомата">
            <div class="net-intro">
              <img class="net-cover" alt="" width="1354" height="880">
              <div class="net-intro-content">
                <h2>Открыть автомат</h2>
                <p>Проведи сигнал через три контура. Собери символы по порядку и оставь ход на выход.</p>
                <button class="net-primary net-start" type="button">Подключиться</button>
              </div>
            </div>
            <div class="net-play" hidden>
              <div class="net-hud">
                <p><span>Буфер</span><strong class="net-buffer"></strong></p>
                <p><span>Трассировка ICE</span><strong class="net-trace"></strong></p>
                <p><span>Время</span><strong class="net-time"></strong></p>
              </div>
              <div class="net-target"><span>Последовательность</span><ol class="net-sequence"></ol></div>
              <div class="net-matrix">
                <div class="net-grid" role="group" aria-label="Матрица пять на пять"></div>
                <canvas width="500" height="500" aria-hidden="true"></canvas>
              </div>
              <p class="net-status" role="status" aria-atomic="true"></p>
              <div class="net-actions">
                <button class="net-reset" type="button">Перезапустить контур</button>
                <button class="net-primary net-next" type="button" hidden>Следующий контур</button>
              </div>
            </div>
          </section>
          <aside class="net-side">
            <div class="net-guide">
              <img class="net-cat" alt="" width="144" height="144">
              <div><h2>Жужжиль Сильверхенд</h2><p class="net-advice">Подключись к автомату. Первый контур простой, а дальше начнут искать твой сигнал.</p></div>
            </div>
            <details class="net-rules">
              <summary>Правила игры</summary>
              <p>На ПК используй стрелки, WASD или мышь. На телефоне касайся соседней клетки. Двигаться можно по вертикали и горизонтали.</p>
              <p>Шаг стоит одну ячейку буфера. Символ срабатывает, когда он следующий в последовательности. Активированную клетку можно посетить снова. Выход открывается после последнего символа.</p>
            </details>
            <dl class="net-legend" hidden></dl>
            <p class="net-devices" hidden></p>
            <p class="net-best" hidden></p>
          </aside>
        </div>
      </main>
      <dialog class="net-dialog net-pause-dialog" aria-labelledby="net-pause-title">
        <h2 id="net-pause-title">Пауза</h2>
        <div class="net-actions">
          <button class="net-primary net-resume" type="button">Продолжить</button>
          <button class="net-restart" type="button">Начать заново</button>
          <button class="net-music" type="button"></button>
          <button class="net-exit" type="button">К календарю</button>
        </div>
      </dialog>
      <dialog class="net-dialog net-result" aria-labelledby="net-result-title">
        <p class="net-kicker">Доступ получен</p>
        <h2 id="net-result-title">Автомат выдал NiCola</h2>
        <p class="net-score"></p><p class="net-medal" hidden>Тихий вход · обнаружений за всю партию нет.</p>
        <div class="net-actions">
          <button class="net-primary net-replay" type="button">Сыграть ещё раз</button>
          <button class="net-result-exit" type="button">К календарю</button>
        </div>
      </dialog>
    </div>`;

  const get = (selector) => host.querySelector(selector);
  const matrix = get(".net-matrix");
  const grid = get(".net-grid");
  const canvas = get(".net-matrix canvas");
  const context = canvas.getContext("2d");
  const pause = get(".net-pause");
  const pauseDialog = get(".net-pause-dialog");
  const result = get(".net-result");
  const reset = get(".net-reset");
  const next = get(".net-next");
  const status = get(".net-status");
  const record = gameRecord("cyberpunk");
  const listeners = new AbortController();
  const stageMarkers = [...get(".net-stages").children];
  const resize = new ResizeObserver(drawPath);
  resize.observe(matrix);
  get(".net-cat").src = options.portrait;
  get(".net-cover").src = options.label;

  let levelIndex = 0;
  let level;
  let circuit;
  let buttons = [];
  let chips = [];
  let startedAt;
  let runningTime = 0;
  let retries = 0;
  let spareBuffer = 0;
  let peakTrace = 0;

  function seconds() {
    return Math.floor((runningTime + (startedAt === undefined ? 0 : performance.now() - startedAt)) / 1000);
  }

  function renderTime() {
    get(".net-time").textContent = formatTime(seconds());
  }

  function stopClock() {
    if (startedAt !== undefined) runningTime += performance.now() - startedAt;
    startedAt = undefined;
    renderTime();
  }

  function renderBest() {
    const best = get(".net-best");
    best.hidden = !record.wins;
    best.textContent = `Рекорд: ${record.best} очков`;
  }

  function drawPath() {
    if (!context || !circuit || !matrix.clientWidth) return;
    const bounds = canvas.getBoundingClientRect();
    const xScale = canvas.width / bounds.width;
    const yScale = canvas.height / bounds.height;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.beginPath();
    circuit.path.forEach((index, i) => {
      const cell = buttons[index].getBoundingClientRect();
      const x = (cell.left + cell.width / 2 - bounds.left) * xScale;
      const y = (cell.top + cell.height / 2 - bounds.top) * yScale;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.lineWidth = 2;
    context.lineJoin = "round";
    context.strokeStyle = "#69e8ee5e";
    context.stroke();
  }

  function render() {
    get(".net-buffer").textContent = String(circuit.buffer).padStart(2, "0");
    get(".net-buffer").classList.toggle("net-critical", circuit.buffer <= 2);
    get(".net-trace").textContent = level.traceLimit ? `${circuit.trace} / ${level.traceLimit}` : "—";
    get(".net-trace").classList.toggle("net-critical", circuit.trace > 0);
    chips.forEach((chip, index) => {
      chip.classList.toggle("net-acquired", index < circuit.sequenceIndex);
      if (index === circuit.sequenceIndex) chip.setAttribute("aria-current", "step");
      else chip.removeAttribute("aria-current");
    });
    const visited = new Set(circuit.path);
    buttons.forEach((button, index) => {
      const tile = level.board[index];
      const current = circuit.position === index;
      const locked = tile === "E" && circuit.sequenceIndex < level.sequence.length || tile === "n" && !circuit.key;
      const available = circuit.phase === "playing" && adjacent(circuit.position, index) && tile !== "#"
        && (tile !== "E" || !locked);
      button.tabIndex = current && circuit.phase === "playing" ? 0 : -1;
      button.classList.toggle("net-current", current);
      button.classList.toggle("net-available", available);
      button.classList.toggle("net-visited", visited.has(index));
      button.classList.toggle("net-activated", circuit.collected.has(index));
      button.classList.toggle("net-locked", locked);
      button.setAttribute("aria-label", `Ряд ${Math.floor(index / cellCount) + 1}, столбец ${index % cellCount + 1}. ${tiles[tile][1]}${locked ? ", закрыт" : ""}${current ? ", сигнал здесь" : ""}`);
    });
    const devices = get(".net-devices");
    devices.hidden = levelIndex < 2;
    devices.textContent = `Ключ: ${circuit.key ? "найден" : "ищем"} · Daemon: ${["выкл.", "ищем β", "завершён"][circuit.daemon]}`;
    drawPath();
  }

  function load(index) {
    levelIndex = index;
    level = levels[index];
    circuit = newCircuit(level);
    get(".net-advice").textContent = level.advice;
    status.textContent = "Сигнал на входе. Выбери соседнюю клетку.";
    next.hidden = true;
    reset.hidden = false;
    chips = level.sequence.map((tile) => {
      const chip = document.createElement("li");
      chip.textContent = tiles[tile][0];
      return chip;
    });
    get(".net-sequence").replaceChildren(...chips);
    buttons = [...level.board].map((tile, position) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "net-cell";
      button.dataset.tile = tile;
      button.innerHTML = `<span>${tiles[tile][0]}</span>`;
      button.addEventListener("click", () => move(position));
      return button;
    });
    grid.replaceChildren(...buttons);
    stageMarkers.forEach((item, position) => {
      if (position === index) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
      item.classList.toggle("net-cleared", position < index);
    });
    const legend = get(".net-legend");
    const entries = [
      ...(index >= 1 ? [["ICE", "Трассировка +2 за каждый проход"]] : []),
      ...(index >= 2 ? [["RAM", "Один дополнительный ход"], ["КЛЮЧ", "Открывает шифрованную N"], ["α → β", "Daemon сбрасывает текущую трассировку"]] : []),
    ];
    legend.hidden = !entries.length;
    legend.innerHTML = entries.map(([name, description]) => `<div><dt>${name}</dt><dd>${description}</dd></div>`).join("");
    render();
    buttons[circuit.position].focus({ preventScroll: true });
  }

  function newRun() {
    retries = spareBuffer = peakTrace = runningTime = 0;
    startedAt = performance.now();
    record.launches += 1;
    saveProfile();
    get(".net-intro").hidden = true;
    get(".net-play").hidden = false;
    pause.disabled = false;
    load(0);
    renderTime();
  }

  function winRun() {
    stopClock();
    pause.disabled = true;
    const elapsed = seconds();
    const score = Math.max(0, 1000 + spareBuffer * 25 - peakTrace * 50 - retries * 75 - elapsed);
    record.wins += 1;
    record.best = Math.max(record.best, score);
    saveProfile();
    renderBest();
    get(".net-advice").textContent = "Три контура открыты. Забирай банку, пока автомат не передумал.";
    get(".net-score").textContent = `Время ${formatTime(elapsed)} · Запас буфера ${spareBuffer} · Пик ICE ${peakTrace} · Очки ${score} · Рекорд ${record.best}`;
    get(".net-medal").hidden = peakTrace !== 0;
    result.showModal();
  }

  function move(position) {
    const change = stepCircuit(level, circuit, position);
    if (!change) return;
    const target = level.sequence[circuit.sequenceIndex];
    peakTrace = Math.max(peakTrace, circuit.peakTrace);
    if (circuit.phase === "trace") {
      status.textContent = "ICE вычислил сигнал. Перезапусти контур и попробуй другой путь.";
    } else if (circuit.phase === "buffer") {
      status.textContent = "Буфер закончился. Перезапусти контур и сократи маршрут.";
    } else if (circuit.phase === "clear") {
      status.textContent = "Сигнал на выходе. Контур открыт.";
      spareBuffer += circuit.buffer;
      reset.hidden = true;
      if (levelIndex === levels.length - 1) winRun();
      else next.hidden = false;
    } else {
      status.textContent = feedback[change.event] ?? (target ? `Следующий символ — ${tiles[target][0]}.` : "Последовательность собрана. Веди сигнал к выходу.");
    }
    render();
    if (circuit.phase === "playing") buttons[circuit.position].focus({ preventScroll: true });
    else if (!next.hidden) next.focus({ preventScroll: true });
    else if (!result.open) reset.focus({ preventScroll: true });
  }

  function showPause() {
    if (pause.disabled || pauseDialog.open || result.open) return;
    stopClock();
    get(".net-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
    pauseDialog.showModal();
  }

  grid.addEventListener("keydown", (event) => {
    const direction = keys[event.key.toLowerCase()];
    if (!Array.isArray(direction)) return;
    event.preventDefault();
    const [dy, dx] = direction;
    const row = Math.floor(circuit.position / cellCount) + dy;
    const column = circuit.position % cellCount + dx;
    if (row >= 0 && row < cellCount && column >= 0 && column < cellCount) move(row * cellCount + column);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !pause.disabled && !pauseDialog.open && !result.open) {
      event.preventDefault();
      showPause();
    }
  }, { signal: listeners.signal });
  pause.addEventListener("click", showPause);
  pauseDialog.addEventListener("close", () => { startedAt ??= performance.now(); });
  get(".net-resume").addEventListener("click", () => pauseDialog.close());
  get(".net-music").addEventListener("click", () => {
    options.toggleMusic();
    get(".net-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
  });
  get(".net-restart").addEventListener("click", () => {
    pauseDialog.close();
    newRun();
  });
  get(".net-replay").addEventListener("click", () => {
    result.close();
    newRun();
  });
  result.addEventListener("cancel", (event) => event.preventDefault());
  reset.addEventListener("click", () => {
    retries += 1;
    load(levelIndex);
  });
  next.addEventListener("click", () => load(levelIndex + 1));
  get(".net-start").addEventListener("click", newRun);
  [".net-back", ".net-exit", ".net-result-exit"].forEach((selector) => get(selector).addEventListener("click", options.leave));
  const timer = window.setInterval(renderTime, 300);
  renderBest();
  get(".net-start").focus({ preventScroll: true });
  return () => {
    window.clearInterval(timer);
    listeners.abort();
    resize.disconnect();
    host.replaceChildren();
  };
}
