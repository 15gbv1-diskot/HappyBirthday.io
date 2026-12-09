import { assignJob, days, forecastVault, newVault, nextVaultDay, productionRooms, residents, resources, rooms } from "./model.js";
import { gameRecord, saveProfile } from "../profile.js";
const floorRooms = ["food", "water", "power", "workshop"];
function bind(parent, selector) {
  return parent.querySelector(selector);
}
export function mountGame(host, options) {
  host.innerHTML = `
  <div class="vault-v2">
   <header class="v2-top">
    <button class="v2-back" type="button">← К календарю</button>
    <span>КОЛА.КЛУБ <b>/</b> FALLOUT</span>
    <button class="v2-pause" type="button" disabled>Пауза</button>
   </header>
   <main class="v2-wrap">
    <div class="v2-heading">
     <div><p class="v2-kicker">Убежище · Nuka-Cola</p><h1>Семь дней в Убежище</h1></div>
     <div class="v2-day" hidden></div>
    </div>
    <div class="v2-intro">
     <figure class="v2-intro-scene" aria-hidden="true"></figure>
     <div class="v2-intro-copy">
      <img class="v2-intro-cat" alt="" width="140" height="140">
      <h2>Жуж-кэт</h2>
      <p>Семь дней до отбоя тревоги. Назначай жителей на работу, сверяй прогноз запасов и прибереги банку Nuka-Cola для трудной смены.</p>
      <p class="v2-best"></p>
      <button type="button" class="v2-primary v2-start">Начать игру</button>
     </div>
    </div>
    <div class="v2-play" hidden>
     <div class="v2-resources" aria-label="Запасы убежища"></div>
     <div class="v2-workspace">
      <div class="v2-scene">
       <div class="v2-doors"><span>Герметичная дверь</span><button type="button" class="v2-outside" data-job="outside">Вылазка</button></div>
       <div class="v2-floor">
        ${floorRooms.map((room) => `<button type="button" class="v2-room" data-job="${room}"><span class="v2-room-label">${rooms[room]}</span><span class="v2-room-output"></span><span class="v2-room-workers"></span></button>`).join("")}
       </div>
      </div>
      <aside class="v2-console">
       <div class="v2-brief">
        <img class="v2-cat" alt="" width="86" height="86">
        <div><strong>Жуж-кэт</strong><p class="v2-forecast"></p></div>
       </div>
       <h2>Жители</h2>
       <div class="v2-roster" role="group" aria-label="Выбор жителя"></div>
       <p class="v2-instruction" role="status">Выбери жителя, затем комнату.</p>
       <div class="v2-assignment">
        <button class="v2-clear" type="button">Снять с работы</button>
        <button class="v2-cola" type="button" aria-pressed="false">Nuka-Cola · +1 работа</button>
       </div>
       <details class="v2-help"><summary>Правила игры</summary><p>Мышью можно перетащить жителя в комнату. Клавиатурой и на телефоне выбери жителя, затем комнату. Каждый день выработка и находки сначала прибавляются к запасам, затем списывается расход. Если хотя бы один запас уйдёт ниже нуля, смена закончится поражением.</p><p>Одна банка Nuka-Cola даёт уже занятому жителю дополнительную работу внутри Убежища. Банка расходуется в конце дня, только если дополнительная работа назначена.</p></details>
      </aside>
      <section class="v2-expedition" aria-label="Маршруты вылазки" hidden>
       <h2>Маршрут вылазки</h2>
       <div class="v2-routes"></div>
      </section>
      <div class="v2-footer"><p class="v2-warning" role="status"></p><button class="v2-primary v2-end" type="button">Закончить день</button></div>
     </div>
    </div>
   </main>
   <dialog class="v2-dialog v2-report" aria-labelledby="v2-report-title">
    <p class="v2-kicker">Сводка убежища</p>
    <h2 id="v2-report-title"></h2>
    <p class="v2-result"></p>
    <div class="v2-result-stock"></div>
    <ul class="v2-result-crew" aria-label="Состояние жителей"></ul>
    <p class="v2-tomorrow"></p>
    <div class="v2-dialog-actions"><button class="v2-primary v2-next" type="button"></button><button class="v2-report-exit" type="button">К календарю</button></div>
   </dialog>
   <dialog class="v2-dialog v2-pause-dialog" aria-labelledby="v2-pause-title">
    <h2 id="v2-pause-title">Пауза</h2>
    <div class="v2-dialog-actions">
     <button type="button" class="v2-primary v2-resume">Продолжить</button>
     <button type="button" class="v2-restart">Начать заново</button>
     <button type="button" class="v2-music"></button>
     <button type="button" class="v2-exit">К календарю</button>
    </div>
   </dialog>
  </div>`;
  const get = (selector) => bind(host, selector);
  const btn = (selector) => get(selector);
  const intro = get(".v2-intro");
  const play = get(".v2-play");
  const roster = get(".v2-roster");
  const expedition = get(".v2-expedition");
  const stockDisplay = get(".v2-resources");
  const info = get(".v2-instruction");
  const dayBadge = get(".v2-day");
  const cola = btn(".v2-cola");
  const clearJob = btn(".v2-clear");
  const finish = btn(".v2-end");
  const pause = btn(".v2-pause");
  const report = get(".v2-report");
  const pauseDialog = get(".v2-pause-dialog");
  const scene = get(".v2-scene");
  const record = gameRecord("fallout");
  const listeners = new AbortController();
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let state = newVault();
  let selected = 0;
  let boostMode = false;
  let finished = false;
  let settlement = forecastVault(state);
  let animation;
  for (const img of host.querySelectorAll(".v2-cat, .v2-intro-cat"))
    img.src = options.portrait;
  get(".v2-best").textContent = record.wins ? `Лучший результат: ${record.best} единиц припасов` : "";
  const rosterButtons = residents.map((resident, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.draggable = true;
    button.className = "v2-resident";
    button.dataset.color = resident.color;
    button.innerHTML = `<i class="v2-portrait" aria-hidden="true"></i><span><strong>${resident.name}</strong><small>${resident.role}</small><small class="v2-person-job"></small></span>`;
    button.addEventListener("click", () => select(index));
    button.addEventListener("dragstart", (event) => {
      if (!event.dataTransfer || animation !== undefined) {
        event.preventDefault();
        return;
      }
      event.dataTransfer.setData("text/x-colaclub-resident", String(index));
      event.dataTransfer.effectAllowed = "move";
    });
    roster.append(button);
    return button;
  });
  const jobButtons = [...host.querySelectorAll("[data-job]")];
  const safeIndex = (index) => Number.isInteger(index) && index >= 0 && index < residents.length;
  function select(index) {
    selected = index;
    boostMode = false;
    info.textContent = `${residents[index].name} · выбери комнату или вылазку.`;
    render();
  }
  function assign(job, dragIndex) {
    if (animation !== undefined)
      return;
    if (dragIndex !== undefined) {
      selected = dragIndex;
      boostMode = false;
    }
    if (!assignJob(state, selected, job, boostMode)) {
      info.textContent = boostMode ? "Для второй работы выбери комнату внутри Убежища." : "На вылазку может уйти только один житель.";
      return;
    }
    info.textContent = boostMode ? `Дополнительная работа: ${rooms[job]}.` : `${residents[selected].name} · ${rooms[job]}.`;
    boostMode = false;
    render();
  }
  for (const button of jobButtons) {
    const job = button.dataset.job;
    button.addEventListener("click", () => assign(job));
    button.addEventListener("dragover", (event) => {
      if (event.dataTransfer?.types.includes("text/x-colaclub-resident"))
        event.preventDefault();
    });
    button.addEventListener("drop", (event) => {
      const data = event.dataTransfer?.getData("text/x-colaclub-resident");
      if (!data || !safeIndex(Number(data)))
        return;
      event.preventDefault();
      assign(job, Number(data));
    });
  }
  function renderRoutes() {
    const routes = days[state.day].routes;
    expedition.hidden = !routes.length || !state.jobs.includes("outside");
    const target = get(".v2-routes");
    if (routes.length !== target.children.length || target.dataset.day !== String(state.day)) {
      target.dataset.day = String(state.day);
      target.replaceChildren(...routes.map((route, index) => {
        const button = document.createElement("button");
        button.type = "button";
        const loot = route.loot.flatMap((quantity, i) => quantity ? [`${resources[i]} +${quantity}`] : []).join(" · ");
        button.innerHTML = `<strong>${route.name}</strong><small>${loot}</small><small>${route.fatigue ? "Долгий путь · усталость завтра" : "Короткий путь · без усталости"}</small>`;
        button.addEventListener("click", () => {
          state.route = index;
          render();
        });
        return button;
      }));
    }
    [...target.children].forEach((button, index) => button.setAttribute("aria-pressed", String(state.route === index)));
  }
  function render() {
    const day = days[state.day];
    const outlook = forecastVault(state);
    dayBadge.textContent = `День ${state.day + 1} / ${days.length} · ${day.title}`;
    get(".v2-forecast").textContent = day.briefing;
    scene.classList.toggle("is-storm", state.day >= 5);
    stockDisplay.innerHTML = resources.map((label, index) => `
   <div class="${outlook.balance[index] < 0 ? "v2-deficit" : ""}">
    <span>${label}</span><strong>${state.stock[index]} <i aria-hidden="true">→</i> ${outlook.balance[index]}</strong>
    <small>Производство +${outlook.production[index]} · вылазка +${outlook.loot[index]} · расход −${outlook.upkeep[index]}</small>
   </div>`).join("");
    get(".v2-warning").textContent = outlook.balance.some((quantity) => quantity < 0)
      ? `Дефицит к вечеру: ${resources.filter((_, index) => outlook.balance[index] < 0).join(", ").toLowerCase()}.`
      : "Прогноз: запасов хватит на смену.";
    rosterButtons.forEach((button, index) => {
      const job = state.jobs[index];
      button.setAttribute("aria-pressed", String(index === selected));
      bind(button, ".v2-person-job").textContent = `${job ? rooms[job] : "Свободен"}${state.tired === index ? " · усталость" : ""}${state.extra?.resident === index ? " · +1 работа" : ""}`;
    });
    jobButtons.forEach((button) => {
      const job = button.dataset.job;
      const primary = state.jobs.flatMap((assigned, index) => assigned === job ? [residents[index]] : []);
      const extra = state.extra?.job === job ? [residents[state.extra.resident]] : [];
      button.classList.toggle("v2-staffed", primary.length + extra.length > 0);
      if (job === "outside") {
        button.disabled = day.routes.length === 0;
        button.textContent = day.routes.length ? primary[0] ? `Вылазка · ${primary[0].name}` : "Назначить на вылазку" : "Вылазки закрыты";
        return;
      }
      const index = productionRooms.findIndex((room) => room === job);
      if (index >= 0) {
        const proposed = { ...state, jobs: [...state.jobs] };
        const assigned = assignJob(proposed, selected, job, boostMode);
        const after = assigned ? forecastVault(proposed).production[index] : outlook.production[index];
        bind(button, ".v2-room-output").textContent = after === outlook.production[index]
          ? `+${after} за смену`
          : `+${outlook.production[index]} → +${after} за смену`;
      }
      else {
        bind(button, ".v2-room-output").textContent = day.repair?.explanation ?? "Сегодня ремонт не нужен";
      }
      bind(button, ".v2-room-workers").innerHTML = [...primary, ...extra].map((resident) => `<i class="v2-operator" data-color="${resident.color}" title="${resident.name}" aria-hidden="true"></i>`).join("");
      button.setAttribute("aria-label", `${rooms[job]}, ${primary.map(({ name }) => name).join(", ") || "свободно"}${extra.length ? `, дополнительная работа: ${extra[0].name}` : ""}`);
    });
    clearJob.disabled = !state.jobs[selected];
    cola.disabled = !state.cola || (!state.jobs[selected] && !state.extra);
    cola.setAttribute("aria-pressed", String(boostMode || Boolean(state.extra)));
    cola.textContent = !state.cola ? "Nuka-Cola выпита" : state.extra ? "Отменить доп. работу" : boostMode ? "Выбери комнату" : "Nuka-Cola · +1 работа";
    renderRoutes();
  }
  function startRun() {
    state = newVault();
    selected = 0;
    boostMode = finished = false;
    record.launches += 1;
    saveProfile();
    pause.disabled = false;
    intro.hidden = true;
    play.hidden = dayBadge.hidden = false;
    info.textContent = "Выбери жителя, затем комнату.";
    render();
    rosterButtons[0].focus();
  }
  function showReport() {
    animation = undefined;
    scene.classList.remove("v2-working");
    finish.disabled = false;
    pause.disabled = false;
    play.inert = false;
    const failed = settlement.balance.some((quantity) => quantity < 0);
    const won = !failed && state.day === days.length - 1;
    finished = failed || won;
    const notes = [];
    if (settlement.route) {
      notes.push(`${settlement.route.name}. Добыча: ${settlement.loot.flatMap((amount, index) => amount ? [`${resources[index]} +${amount}`] : []).join(", ")}.`);
      if (settlement.tired !== null)
        notes.push(`${residents[settlement.tired].name} устанет и завтра произведёт на единицу меньше.`);
    }
    if (state.extra)
      notes.push("Nuka-Cola дала дополнительную работу.");
    if (failed)
      notes.push(`Не хватило припасов: ${resources.filter((_, index) => settlement.balance[index] < 0).join(", ").toLowerCase()}.`);
    if (won) {
      const score = settlement.balance.reduce((total, quantity) => total + quantity, 0);
      record.wins += 1;
      record.best = Math.max(record.best, score);
      saveProfile();
      notes.push(`Все четверо встретили утро восьмого дня. Осталось ${score} единиц припасов. Рекорд: ${record.best}.`);
    }
    get("#v2-report-title").textContent = won ? "Буря позади" : failed ? "Убежище остановилось" : `Итоги дня ${state.day + 1}`;
    get(".v2-result").textContent = notes.length ? notes.join(" ") : "Смена завершена. Все жители вернулись в жилой отсек.";
    get(".v2-result-stock").innerHTML = resources.map((label, i) => `<div><span>${label}</span><strong>${settlement.balance[i]}</strong></div>`).join("");
    get(".v2-result-crew").innerHTML = residents.map(({ name }, index) => `<li><strong>${name}</strong><span>${settlement.tired === index ? "Усталость" : state.jobs[index] === "outside" ? "Вернулся" : "В строю"}</span></li>`).join("");
    get(".v2-tomorrow").textContent = finished ? "" : `Завтра: ${days[state.day + 1].title.toLowerCase()}.`;
    btn(".v2-next").textContent = finished ? "Сыграть ещё раз" : "Следующий день";
    report.showModal();
    btn(".v2-next").focus();
  }
  function pauseGame() {
    if (intro.hidden && !report.open && !pauseDialog.open && animation === undefined) {
      btn(".v2-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
      pauseDialog.showModal();
    }
  }
  btn(".v2-start").addEventListener("click", startRun);
  btn(".v2-back").addEventListener("click", options.leave);
  btn(".v2-exit").addEventListener("click", options.leave);
  btn(".v2-report-exit").addEventListener("click", options.leave);
  pause.addEventListener("click", pauseGame);
  btn(".v2-resume").addEventListener("click", () => pauseDialog.close());
  btn(".v2-restart").addEventListener("click", () => {
    pauseDialog.close();
    startRun();
  });
  btn(".v2-music").addEventListener("click", () => {
    options.toggleMusic();
    btn(".v2-music").textContent = options.musicEnabled() ? "Выключить музыку" : "Включить музыку";
  });
  clearJob.addEventListener("click", () => {
    assignJob(state, selected, null, false);
    boostMode = false;
    info.textContent = `${residents[selected].name} ждёт назначения.`;
    render();
  });
  cola.addEventListener("click", () => {
    if (state.extra) {
      state.extra = null;
      info.textContent = "Банка снова в запасе.";
    }
    else {
      boostMode = !boostMode;
      info.textContent = boostMode ? "Выбери комнату для второй работы." : "Выбери жителя, затем комнату.";
    }
    render();
  });
  finish.addEventListener("click", () => {
    settlement = forecastVault(state);
    pause.disabled = finish.disabled = true;
    play.inert = true;
    scene.classList.add("v2-working");
    animation = window.setTimeout(showReport, reduceMotion.matches ? 0 : 650);
  });
  report.addEventListener("cancel", (event) => event.preventDefault());
  btn(".v2-next").addEventListener("click", () => {
    report.close();
    if (finished) {
      startRun();
    }
    else {
      state = nextVaultDay(state, settlement);
      boostMode = false;
      info.textContent = "Назначения перенесены. Проверь прогноз на новую смену.";
      render();
      rosterButtons[selected].focus();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !pauseDialog.open && !report.open && intro.hidden) {
      event.preventDefault();
      pauseGame();
    }
  }, { signal: listeners.signal });
  btn(".v2-start").focus();
  return () => {
    clearTimeout(animation);
    listeners.abort();
    host.replaceChildren();
  };
}
