import { gameRecord, saveProfile } from "../profile.js";
import {
  advanceShop, buyCase, caseSize, catalog, handleIssue, newShop, nextPeriod, orderProblem, orderValue,
  packOrder, periods, profiles, profit, restock, sellOrder, setPrice, startPeriod, turnAway, unitPrice,
} from "./model.js";

const fixedStep = .05;
const labels = ["Скидка", "Обычная", "Высокая"];

function stamp(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

export function mountGame(host, options) {
  host.innerHTML = `
    <div class="buzz">
      <header class="buzz-top">
        <button class="buzz-back" type="button">← К календарю</button>
        <span>КОЛА.КЛУБ <b>/</b> СИМПСОНЫ</span>
        <button class="buzz-pause" type="button" disabled>Пауза</button>
      </header>
      <main class="buzz-shell">
        <div class="buzz-heading">
          <div><p class="buzz-kicker">Симпсоны · Buzz Cola</p><h1>Смена в магазине Апу</h1></div>
          <ol class="buzz-periods" aria-label="Периоды смены">${periods.map(({ name }) => `<li>${name}</li>`).join("")}</ol>
        </div>
        <dl class="buzz-hud">
          <div><dt>В кассе</dt><dd class="buzz-cash"></dd></div>
          <div><dt>Прибыль</dt><dd class="buzz-profit"></dd></div>
          <div><dt>Обслужено</dt><dd class="buzz-count"></dd></div>
          <div><dt>До закрытия</dt><dd class="buzz-clock"></dd></div>
        </dl>
        <div class="buzz-layout">
          <section class="buzz-stock" aria-labelledby="buzz-stock-title">
            <header><h2 id="buzz-stock-title">Полки магазина</h2><p class="buzz-stock-caption"></p></header>
            <div class="buzz-products"></div>
          </section>
          <aside class="buzz-side">
            <div class="buzz-guide">
              <img class="buzz-cat" alt="" width="90" height="100">
              <div><h2>Апужик</h2><p class="buzz-tip"></p></div>
            </div>
            <div class="buzz-prep">
              <button class="buzz-primary buzz-open" type="button"></button>
            </div>
            <section class="buzz-register" aria-labelledby="buzz-register-title" hidden>
              <h2 id="buzz-register-title">Касса</h2>
              <div class="buzz-issue" hidden>
                <strong class="buzz-issue-title"></strong>
                <p class="buzz-issue-copy"></p>
                <button class="buzz-inspect" type="button"></button>
              </div>
              <ol class="buzz-queue" aria-label="Очередь покупателей"></ol>
              <div class="buzz-order">
                <h3 class="buzz-client">Очередь пуста</h3>
                <p class="buzz-quote"></p>
                <progress class="buzz-patience" aria-label="Терпение покупателя" max="1" value="0" hidden></progress>
                <ul class="buzz-items" aria-label="Товары в заказе"></ul>
                <p class="buzz-missing"></p>
                <div class="buzz-needed" aria-label="Пополнить полки для заказа"></div>
                <div class="buzz-actions">
                  <button class="buzz-primary buzz-checkout" type="button" disabled>Собрать заказ</button>
                  <button class="buzz-decline" type="button" disabled>Пропустить</button>
                </div>
              </div>
            </section>
            <p class="buzz-status" role="status" aria-atomic="true"></p>
            <details class="buzz-help">
              <summary>Правила магазина</summary>
              <p>Перед открытием купи коробки и выставь цены. Первые товары сами встанут на полки. Остальные останутся на складе.</p>
              <p>У кассы собери заказ и пробей чек. Если нужного товара мало, пополни полку. Во время пополнения, проверки зала или ремонта касса ждёт, а покупатели продолжают терять терпение.</p>
            </details>
            <p class="buzz-best" hidden></p>
          </aside>
        </div>
      </main>
      <dialog class="buzz-dialog buzz-pause-dialog" aria-labelledby="buzz-pause-title">
        <h2 id="buzz-pause-title">Пауза</h2>
        <div class="buzz-actions">
          <button type="button" class="buzz-primary buzz-resume">Продолжить</button>
          <button type="button" class="buzz-restart">Начать заново</button>
          <button type="button" class="buzz-music"></button>
          <button type="button" class="buzz-exit">К календарю</button>
        </div>
      </dialog>
      <dialog class="buzz-dialog buzz-report" aria-labelledby="buzz-report-title">
        <p class="buzz-kicker buzz-report-context"></p>
        <h2 id="buzz-report-title"></h2>
        <dl class="buzz-report-totals"></dl>
        <p class="buzz-medals" hidden></p>
        <div class="buzz-actions">
          <button type="button" class="buzz-primary buzz-next"></button>
          <button type="button" class="buzz-report-exit">К календарю</button>
        </div>
      </dialog>
    </div>`;

  const get = (selector) => host.querySelector(selector);
  const root = get(".buzz");
  const products = get(".buzz-products");
  const registers = get(".buzz-register");
  const status = get(".buzz-status");
  const pause = get(".buzz-pause");
  const pauseDialog = get(".buzz-pause-dialog");
  const report = get(".buzz-report");
  const periodTabs = [...get(".buzz-periods").children];
  const next = get(".buzz-next");
  const record = gameRecord("simpsons");
  const listeners = new AbortController();
  get(".buzz-cat").src = options.portrait;

  let state = newShop(record.launches);
  let paused = false;
  let previous;
  let frameId;
  let accumulation = 0;
  let queueSignature;
  let shelfSignature;
  let neededSignature;

  const shelves = catalog.map((item, index) => {
    const card = document.createElement("article");
    card.className = "buzz-product";
    card.dataset.product = item.icon;
    card.innerHTML = `
      <div class="buzz-product-head">
        <h3>${item.name}</h3>
        <strong class="buzz-price"></strong>
      </div>
      <div class="buzz-rack" aria-hidden="true">${Array.from({ length: item.shelf }, () => `<i class="buzz-icon buzz-icon--${item.icon}"></i>`).join("")}</div>
      <p class="buzz-inventory"></p>
      <div class="buzz-purchase">
        <label>Цена за штуку
          <select aria-label="Цена за штуку: ${item.name}">${item.prices.map((price, i) => `<option value="${i}">${price} · ${labels[i]}</option>`).join("")}</select>
        </label>
        <button type="button" class="buzz-buy">Закупить ×${caseSize} · ${item.cost * caseSize}</button>
      </div>
      <button type="button" class="buzz-restock" hidden>Пополнить полку</button>`;
    const query = (selector) => card.querySelector(selector);
    query("select").addEventListener("change", (event) => {
      setPrice(state, index, Number(event.target.value));
      render();
    });
    query(".buzz-buy").addEventListener("click", () => {
      buyCase(state, index);
      render();
    });
    query(".buzz-restock").addEventListener("click", () => {
      restock(state, index);
      render();
    });
    products.append(card);
    return {
      rack: [...query(".buzz-rack").children], price: query(".buzz-price"), inventory: query(".buzz-inventory"),
      buy: query(".buzz-buy"), purchase: query(".buzz-purchase"), restock: query(".buzz-restock"), select: query("select"),
    };
  });

  function showBest() {
    const best = get(".buzz-best");
    best.hidden = !record.wins;
    best.textContent = `Рекорд прибыли: +${record.best}`;
  }

  function renderStock() {
    const planning = state.phase === "plan";
    const signature = [planning, state.cash, Boolean(state.job), ...state.stock.flatMap((item) => [item.shelf, item.back, item.tier])].join("/");
    if (signature === shelfSignature) return;
    shelfSignature = signature;
    shelves.forEach(({ rack, price, inventory, buy, purchase, restock: fill, select }, index) => {
      const { shelf, back, tier } = state.stock[index];
      price.textContent = unitPrice(state, index);
      inventory.textContent = `Полка ${shelf} / ${catalog[index].shelf} · Склад ${back}`;
      rack.forEach((unit, position) => unit.classList.toggle("buzz-empty", position >= shelf));
      select.value = String(tier);
      buy.disabled = state.cash < catalog[index].cost * caseSize || shelf + back + caseSize > 21;
      purchase.hidden = !planning;
      fill.hidden = planning;
      fill.disabled = Boolean(state.job || !back || shelf === catalog[index].shelf);
    });
  }

  function renderRegister() {
    const front = state.queue[0];
    const signature = state.queue.map(({ id, bag }) => `${id}:${bag}`).join("/");
    if (signature !== queueSignature) {
      queueSignature = signature;
      get(".buzz-queue").innerHTML = state.queue.map(({ kind }, index) =>
        `<li class="buzz-person buzz-person--${kind}" title="${profiles[kind].name}"><i aria-hidden="true"></i><span>${index + 1} · ${profiles[kind].name}</span></li>`).join("");
      get(".buzz-client").textContent = front ? profiles[front.kind].name : "Очередь пуста";
      get(".buzz-quote").textContent = front ? profiles[front.kind].line : "Следующий покупатель подойдёт к кассе.";
      get(".buzz-items").innerHTML = front ? front.items.flatMap((quantity, i) => quantity
        ? [`<li><i class="buzz-icon buzz-icon--${catalog[i].icon}" aria-hidden="true"></i>${catalog[i].name} ×${quantity}</li>`]
        : []).join("") : "";
    }

    const patience = get(".buzz-patience");
    patience.hidden = !front;
    patience.max = front ? profiles[front.kind].patience : 1;
    patience.value = front ? Math.max(0, front.until - state.elapsed) : 0;
    const issue = orderProblem(state);
    const missing = get(".buzz-missing");
    missing.textContent = issue;
    const relevant = front && !front.bag
      ? catalog.flatMap((entry, i) => front.items[i] > state.stock[i].shelf && state.stock[i].back ? [i] : [])
      : [];
    const neededSn = relevant.join(",");
    const shortcuts = get(".buzz-needed");
    if (neededSn !== neededSignature) {
      neededSignature = neededSn;
      shortcuts.replaceChildren(...relevant.map((i) => {
        const quick = document.createElement("button");
        quick.type = "button";
        quick.textContent = `Пополнить: ${catalog[i].name}`;
        quick.addEventListener("click", () => {
          restock(state, i);
          render();
        });
        return quick;
      }));
    }
    for (const quick of shortcuts.children) quick.disabled = Boolean(state.job);
    const checkout = get(".buzz-checkout");
    checkout.disabled = !front || Boolean(state.job || issue);
    checkout.textContent = front ? `${front.bag ? "Пробить чек" : "Собрать заказ"} · ${orderValue(state, front)}` : "Собрать заказ";
    get(".buzz-decline").disabled = !front || Boolean(state.job);
  }

  function renderIssue() {
    const { issue } = state;
    get(".buzz-issue").hidden = !issue;
    if (!issue) return;
    const theft = issue.kind === "theft";
    get(".buzz-issue-title").textContent = theft ? `Подозрительный посетитель · ${catalog[issue.product].name}` : "Холодильник отключён";
    const left = Math.ceil(issue.until - state.elapsed);
    get(".buzz-issue-copy").textContent = `На реакцию ${left} с · ${theft ? "Проверка займёт 2,2 с." : "Ремонт займёт 2,8 с."}`;
    const action = get(".buzz-inspect");
    action.textContent = theft ? "Проверить зал" : "Починить холодильник";
    action.disabled = Boolean(state.job);
  }

  function render() {
    const stage = periods[state.period];
    const serving = state.phase === "serve";
    get(".buzz-clock").textContent = serving ? stamp(stage.duration - state.elapsed) : "—";
    get(".buzz-cash").textContent = state.cash;
    const total = profit(state);
    const meter = get(".buzz-profit");
    meter.textContent = total > 0 ? `+${total}` : String(total);
    meter.classList.toggle("buzz-negative", total < 0);
    get(".buzz-count").textContent = state.served;
    if (status.textContent !== state.note) status.textContent = state.note;
    renderStock();
    if (serving) {
      renderRegister();
      renderIssue();
    }
  }

  function showPlan() {
    const stage = periods[state.period];
    root.dataset.phase = "plan";
    get(".buzz-stock-caption").textContent = "Проверь склад, закупи товары и выставь цены.";
    get(".buzz-tip").textContent = stage.forecast;
    get(".buzz-prep").hidden = false;
    registers.hidden = true;
    get(".buzz-open").textContent = state.period === 0 ? "Открыть магазин" : `Открыть · ${stage.name.toLowerCase()}`;
    pause.disabled = true;
    queueSignature = shelfSignature = neededSignature = undefined;
    periodTabs.forEach((tab, index) => {
      if (state.period === index) tab.setAttribute("aria-current", "step");
      else tab.removeAttribute("aria-current");
      tab.classList.toggle("buzz-past", index < state.period);
    });
    render();
    shelves[0].select.focus({ preventScroll: true });
  }

  function openPeriod() {
    if (!startPeriod(state)) return;
    if (state.period === 0) {
      record.launches += 1;
      saveProfile();
    }
    root.dataset.phase = "serve";
    get(".buzz-stock-caption").textContent = "Пополняй полки со склада по ходу смены.";
    get(".buzz-prep").hidden = true;
    registers.hidden = false;
    pause.disabled = false;
    render();
    if (matchMedia("(max-width: 860px)").matches) registers.scrollIntoView({ block: "nearest" });
    resumeFrames();
  }

  function reportPeriod(final = false) {
    pause.disabled = true;
    const last = state.period === periods.length - 1;
    const total = profit(state);
    const remaining = state.stock.reduce((sum, item) => sum + item.shelf + item.back, 0);
    get(".buzz-report-context").textContent = final ? "Итог смены" : `Итоги · ${periods[state.period].name.toLowerCase()}`;
    get("#buzz-report-title").textContent = final ? (total > 0 ? "Магазин в плюсе" : "Прибыли за смену нет")
      : last ? "Магазин закрыт" : "Период завершён";
    const numbers = final ? [
      ["Выручка", state.revenue], ["Расходы на закупки", state.spent], ["Чистая прибыль", total],
      ["Обслужено", state.served], ["Ушли", state.lost], ["Украдено", state.stolen], ["Списано", state.spoiled],
      ["Остаток товаров", remaining],
    ] : [
      ["Выручка за период", state.summary.revenue], ["Обслужено", state.summary.served], ["Ушли", state.summary.lost],
      ["Украдено", state.summary.stolen], ["Списано", state.summary.spoiled],
    ];
    get(".buzz-report-totals").innerHTML = numbers.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("");
    const medal = get(".buzz-medals");
    medal.hidden = true;
    if (final) {
      state.phase = "done";
      if (total > 0) {
        record.wins += 1;
        record.best = Math.max(record.best, total);
        saveProfile();
        showBest();
      }
      const merits = [
        state.served >= 23 && "Лучший продавец",
        remaining <= 5 && state.served >= 18 && "Мастер запасов",
        state.stolen === 0 && state.prevented > 0 && "Ни одного вора",
      ].filter(Boolean);
      medal.hidden = !merits.length;
      medal.textContent = merits.join(" · ");
    }
    next.textContent = final ? "Сыграть ещё раз" : last ? "Итог смены" : "К следующему периоду";
    if (!report.open) report.showModal();
  }

  function frame(time) {
    if (paused || state.phase !== "serve") return;
    accumulation += previous === undefined ? 0 : Math.min(.09, (time - previous) / 1000);
    previous = time;
    let updated = false;
    while (accumulation + 1e-8 >= fixedStep && state.phase === "serve") {
      accumulation -= fixedStep;
      advanceShop(state, fixedStep);
      updated = true;
    }
    if (updated) render();
    if (state.phase === "serve") frameId = requestAnimationFrame(frame);
    else reportPeriod();
  }

  function resumeFrames() {
    previous = undefined;
    accumulation = 0;
    frameId = requestAnimationFrame(frame);
  }

  function pauseGame() {
    if (state.phase !== "serve" || paused) return;
    cancelAnimationFrame(frameId);
    paused = true;
    get(".buzz-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
    pauseDialog.showModal();
  }

  get(".buzz-open").addEventListener("click", openPeriod);
  get(".buzz-checkout").addEventListener("click", () => {
    if (state.queue[0]?.bag) sellOrder(state);
    else packOrder(state);
    render();
  });
  get(".buzz-decline").addEventListener("click", () => {
    turnAway(state);
    render();
  });
  get(".buzz-inspect").addEventListener("click", () => {
    handleIssue(state);
    render();
  });
  pause.addEventListener("click", pauseGame);
  pauseDialog.addEventListener("close", () => {
    if (!paused) return;
    paused = false;
    resumeFrames();
  });
  get(".buzz-resume").addEventListener("click", () => pauseDialog.close());
  get(".buzz-restart").addEventListener("click", () => {
    paused = false;
    pauseDialog.close();
    state = newShop(record.launches);
    showPlan();
  });
  get(".buzz-music").addEventListener("click", () => {
    options.toggleMusic();
    get(".buzz-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
  });
  next.addEventListener("click", () => {
    if (state.phase === "done") {
      report.close();
      state = newShop(record.launches);
      showPlan();
    } else if (nextPeriod(state)) {
      report.close();
      showPlan();
    } else {
      reportPeriod(true);
    }
  });
  report.addEventListener("cancel", (event) => event.preventDefault());
  for (const selector of [".buzz-back", ".buzz-exit", ".buzz-report-exit"]) {
    get(selector).addEventListener("click", () => {
      if (state.phase === "report" && state.period === periods.length - 1) reportPeriod(true);
      options.leave();
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.phase === "serve" && !paused) {
      event.preventDefault();
      pauseGame();
    }
  }, { signal: listeners.signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseGame();
  }, { signal: listeners.signal });
  showBest();
  showPlan();
  return () => {
    cancelAnimationFrame(frameId);
    listeners.abort();
    host.replaceChildren();
  };
}
