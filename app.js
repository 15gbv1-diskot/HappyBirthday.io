import { gameRecord, saveProfile } from "./src/profile.js";
import { mountGreeting } from "./src/greeting.js";

const worlds = [
  {
    id: "fallout", activity: "Семь дней в Убежище", mascot: "Жуж-кэт", loadGame: () => import("./src/fallout/game.js"),
    gameStyle: "./src/fallout/vault.css",
    world: "Fallout", drink: "Nuka-Cola", tab: "Fallout", cat: "Fallout", label: "Nuka-Cola",
    description: "Кот из Убежища уже выставил свой большой палец. Самое время открыть Nuka-Cola и устроить привал.",
    sound: "Fallout.mp3",
  },
  {
    id: "gta6", activity: "Горячая доставка eCola", mascot: "Жужик Жуваль", loadGame: () => import("./src/ecola/game.js"),
    gameStyle: "./src/ecola/ecola.css",
    world: "Grand Theft Auto 6", drink: "eCola", tab: "gta6", cat: "GTA6", label: "eCola",
    description: "Розовый закат, пальмы и банка eCola со льдом. Кот уже надел очки и занял лучшее место.",
    sound: "GTA6.mp3",
  },
  {
    id: "roblox", activity: "Конвейер Bloxy Cola", mascot: "Жублокс", loadGame: () => import("./src/bloxy/game.js"),
    gameStyle: "./src/bloxy/bloxy.css",
    world: "Roblox", drink: "Bloxy Cola", tab: "Roblox", cat: "Roblox", label: "Bloxy Cola",
    description: "Квадратные лапы пригодились. Кот собрал банку по блоку и готов поделиться добычей.",
    sound: "Roblox.mp3",
  },
  {
    id: "cyberpunk", activity: "Доступ к NiCola", mascot: "Жужжиль Сильверхенд", loadGame: () => import("./src/nicola/game.js"),
    gameStyle: "./src/nicola/net.css",
    world: "Cyberpunk 2077", drink: "NiCola", tab: "Cyberpunk2077", cat: "Cyberpunk2077", label: "NiCola",
    description: "Найт-Сити уже зажёг вывески. Пока кот настраивает хромированную лапу, доставай NiCola.",
    sound: "Cyberpunk2077.mp3",
  },
  {
    id: "tf2", activity: "Оборона склада Bonk!", mascot: "Жуж-Бонк", loadGame: () => import("./bonk.js"),
    gameStyle: "./bonk.css",
    world: "Team Fortress 2", drink: "Bonk! Atomic Punch", tab: "TeamFortress2", cat: "TeamFortress2", label: "Bonk! Atomic Punch",
    description: "Кот-разведчик забрал Bonk! со склада и уже рвётся с места. Успей открыть банку первым.",
    sound: "TeamFortress2.mp3",
  },
  {
    id: "simpsons", activity: "Смена в магазине Апу", mascot: "Апужик", loadGame: () => import("./src/buzz/game.js"),
    gameStyle: "./src/buzz/buzz.css",
    world: "Симпсоны", drink: "Buzz Cola", tab: "Simpsons", cat: "Simpsons", label: "Buzz Cola",
    description: "Кот из Спрингфилда занял диван. Принеси Buzz Cola и устраивайся рядом.",
    sound: "simpsons.mp3",
  },
  {
    id: "futurama", activity: "Экспресс-доставка Slurm", mascot: "Жуж Фрай", loadGame: () => import("./src/slurm/game.js"),
    gameStyle: "./src/slurm/slurm.css",
    world: "Футурама", drink: "Slurm", tab: "Futurama", cat: "Futurama", label: "slurm",
    description: "Кот из службы доставки привёз партию Slurm. Банка доехала целой, хоть маршрут и пролегал через космос.",
    sound: "futurama.mp3",
  },
];

const cardTemplate = document.querySelector("#card-template");
const birthday = document.querySelector(".birthday");
const dialog = document.querySelector(".detail");
const greeting = document.querySelector(".greeting");
const activityButton = dialog.querySelector(".activity-open");
const activityEntry = dialog.querySelector(".activity-entry");
const activityForm = dialog.querySelector(".activity-form");
const codeInput = dialog.querySelector("#activity-code");
const codeSubmit = activityForm.querySelector("button");
const activityMessage = dialog.querySelector("#activity-message");
const gameScreen = document.querySelector("#game-screen");
const portal = [document.querySelector(".masthead"), document.querySelector(".poster")];
const loadedStyles = new Map();
const unlockedActivities = new Set();
const soundToggle = document.querySelector(".sound-toggle");
const soundLabel = soundToggle.querySelector(".sound-label");
const playButton = document.querySelector(".play-preview");
const status = document.querySelector(".audio-status");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const audio = new Audio();
audio.volume = .65;

let activeWorld;
let activeCard;
let codeRequest;
let disposeFullGame;
let launchToken = 0;
let soundEnabled = true;
let blockedWorld;
let playback;

try {
  soundEnabled = localStorage.getItem("colaclub-sound") !== "off";
} catch {
  // The sound control still works when browser storage is unavailable.
}

function asset(folder, name) {
  return `./assets/image/${folder}/${encodeURIComponent(name)}.png`;
}

function renderCard(world, index) {
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  if (index >= 3) {
    card.querySelector(".card-art").loading = "lazy";
    card.querySelector(".card-cat").loading = "lazy";
  }
  card.querySelector(".card-art").src = asset("tab", `tab_${world.tab}`);
  card.querySelector(".card-cat").src = asset("character", world.cat);
  card.querySelector(".card-number").textContent = index + 1;
  card.querySelector(".card-title").textContent = world.drink;
  card.querySelector(".card-world").textContent = world.world;
  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" && soundEnabled && !dialog.open && !greeting.open) {
      void playPreview(world, "hover");
    }
  });
  card.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || reduceMotion.matches) return;
    const bounds = card.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
    card.style.setProperty("--tilt-x", `${-y * 4}deg`);
    card.style.setProperty("--tilt-y", `${x * 4}deg`);
    card.style.setProperty("--art-x", `${-x * 6}px`);
    card.style.setProperty("--art-y", `${-y * 4}px`);
    card.style.setProperty("--cat-x", `${x * 17}px`);
    card.style.setProperty("--cat-y", `${y * 10}px`);
  });
  function reset() {
    card.removeAttribute("style");
    if (playback?.world === world && playback.origin === "hover") stopPreview();
  }
  card.addEventListener("pointerleave", reset);
  card.addEventListener("pointercancel", reset);
  card.addEventListener("click", () => {
    card.removeAttribute("style");
    openWorld(world, index, card);
  });
  return card;
}

function openWorld(world, index, card) {
  resetActivityPanel();
  activeWorld = world;
  activeCard = card;
  dialog.querySelector(".detail-world").textContent = `${index + 1} / ${world.world}`;
  dialog.querySelector("#detail-title").textContent = world.drink;
  dialog.querySelector(".detail-description").textContent = world.description;
  const label = dialog.querySelector(".detail-label");
  label.src = asset("sodacan", world.label);
  label.alt = `Этикетка ${world.drink}`;
  dialog.querySelector(".detail-cat").src = asset("character", world.cat);
  dialog.querySelector("#activity-title").textContent = world.activity;
  dialog.querySelector(".activity-mascot").textContent = `Ведущий — ${world.mascot}`;
  const record = gameRecord(world.id);
  const recordLabel = dialog.querySelector(".activity-record");
  recordLabel.hidden = !record.wins;
  recordLabel.textContent = `Лучший результат: ${record.best}`;
  status.textContent = "";
  updatePlayButton();
  dialog.showModal();
  if (soundEnabled) void playPreview(world, "detail");
}

function resetActivityPanel() {
  launchToken += 1;
  codeRequest?.abort();
  codeRequest = undefined;
  activityForm.reset();
  codeInput.removeAttribute("aria-invalid");
  codeSubmit.disabled = false;
  activityButton.disabled = false;
  activityForm.hidden = false;
  activityMessage.textContent = "";
  activityEntry.hidden = true;
  activityButton.setAttribute("aria-expanded", "false");
  dialog.scrollTop = 0;
}

function loadGameStyle(path) {
  if (!loadedStyles.has(path)) {
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = path;
    loadedStyles.set(path, new Promise((resolve, reject) => {
      sheet.onload = resolve;
      sheet.onerror = () => {
        loadedStyles.delete(path);
        sheet.remove();
        reject(new Error(`Game stylesheet: ${path}`));
      };
      document.head.append(sheet);
    }));
  }
  return loadedStyles.get(path);
}

async function openActivity(world) {
  if (!unlockedActivities.has(world.id)) return;
  activityEntry.hidden = false;
  activityForm.hidden = true;
  activityButton.setAttribute("aria-expanded", "true");
  if (!world.loadGame) {
    activityMessage.textContent = "Код принят. Эта игра ещё в разработке.";
    return;
  }
  const token = ++launchToken;
  activityButton.disabled = true;
  activityMessage.textContent = "Загружаю игру…";
  let game;
  try {
    [game] = await Promise.all([world.loadGame(), loadGameStyle(world.gameStyle)]);
  } catch {
    if (token === launchToken && dialog.open) {
      activityButton.disabled = false;
      activityMessage.textContent = "Игра не загрузилась. Нажми «Играть», чтобы повторить.";
    }
    return;
  }
  if (token !== launchToken || !dialog.open) return;
  activityButton.disabled = false;
  openFullGame(world, game.mountGame);
}

function openFullGame(world, mount) {
  const previousScroll = window.scrollY;
  const card = activeCard;
  dialog.close();
  portal.forEach((element) => { element.hidden = true; });
  gameScreen.hidden = false;
  window.scrollTo(0, 0);
  disposeFullGame = mount(gameScreen, {
    portrait: asset("character", world.cat),
    label: asset("sodacan", world.label),
    leave() {
      stopPreview();
      disposeFullGame?.();
      disposeFullGame = undefined;
      gameScreen.hidden = true;
      portal.forEach((element) => { element.hidden = false; });
      window.scrollTo(0, previousScroll);
      card?.focus({ preventScroll: true });
    },
    musicEnabled: () => soundEnabled,
    toggleMusic() {
      setSound(!soundEnabled);
      if (soundEnabled) void playPreview(world, "game");
    },
  });
  if (soundEnabled) void playPreview(world, "game");
}

activityButton.addEventListener("click", () => {
  if (unlockedActivities.has(activeWorld.id)) {
    openActivity(activeWorld);
    return;
  }
  activityEntry.hidden = false;
  activityButton.setAttribute("aria-expanded", "true");
  codeInput.focus();
});

codeInput.addEventListener("input", () => {
  codeInput.removeAttribute("aria-invalid");
  activityMessage.textContent = "";
});

activityForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (codeRequest || !dialog.open || activityEntry.hidden) return;
  const world = activeWorld;
  const submittedCode = codeInput.value.trim().toUpperCase();
  if (!submittedCode) {
    activityMessage.textContent = "Введи код из ячейки.";
    codeInput.setAttribute("aria-invalid", "true");
    codeInput.focus();
    return;
  }

  const request = new AbortController();
  codeRequest = request;
  codeSubmit.disabled = true;
  activityMessage.textContent = "Проверяю код…";
  try {
    const response = await fetch("./activity-codes.json", { signal: request.signal });
    if (!response.ok) throw new Error(`Code configuration: ${response.status}`);
    const codes = await response.json();
    if (codeRequest !== request || !dialog.open) return;
    const configuredCode = codes?.[world.id];
    if (typeof configuredCode !== "string" || !configuredCode.trim()) {
      activityMessage.textContent = "Для этой ячейки ещё не задан код.";
      return;
    }
    if (submittedCode !== configuredCode.trim().toUpperCase()) {
      activityMessage.textContent = "Код не подошёл. Проверь символы в своей ячейке.";
      codeInput.setAttribute("aria-invalid", "true");
      codeInput.focus();
      return;
    }
    unlockedActivities.add(world.id);
    activityForm.reset();
    openActivity(world);
  } catch {
    if (codeRequest === request && dialog.open) {
      activityMessage.textContent = "Не удалось загрузить коды. Попробуй ещё раз.";
    }
  } finally {
    if (codeRequest === request) {
      codeRequest = undefined;
      codeSubmit.disabled = false;
    }
  }
});

function updatePlayButton() {
  playButton.textContent = playback?.origin === "detail" ? "Остановить музыку" : "Включить музыку";
}

function stopPreview() {
  playback = undefined;
  audio.pause();
  status.textContent = "";
  updatePlayButton();
}

function updateSoundToggle() {
  const needsPermission = soundEnabled && Boolean(blockedWorld);
  soundToggle.setAttribute("aria-label", needsPermission ? "Разрешить звук" : "Звук");
  soundToggle.setAttribute("aria-pressed", String(soundEnabled && !needsPermission));
  soundLabel.textContent = needsPermission ? "Разрешить звук" : soundEnabled ? "Звук вкл." : "Звук выкл.";
}

async function playPreview(world, origin) {
  const sameTrack = playback?.world === world;
  if (!sameTrack) {
    stopPreview();
    const source = new URL(`./assets/sound/${world.sound}`, document.baseURI).href;
    if (audio.src === source) audio.currentTime = 0;
    else audio.src = source;
  }
  const current = { world, origin };
  playback = current;
  updatePlayButton();

  try {
    await audio.play();
    if (playback !== current) return;
    blockedWorld = undefined;
    updateSoundToggle();
    if (origin === "detail") status.textContent = "Играет музыка";
    if (origin === "permission") stopPreview();
  } catch (error) {
    if (playback !== current) return;
    stopPreview();
    if (error.name === "NotAllowedError") {
      blockedWorld = world;
      updateSoundToggle();
    }
    if (origin === "detail") status.textContent = "Звук недоступен. Попробуй включить его ещё раз.";
  }
}

function setSound(enabled) {
  soundEnabled = enabled;
  updateSoundToggle();
  try {
    localStorage.setItem("colaclub-sound", enabled ? "on" : "off");
  } catch {
    // Keep the preference for this page session.
  }
  if (!enabled) stopPreview();
}

audio.addEventListener("ended", () => {
  if (audio.ended) stopPreview();
});
soundToggle.addEventListener("click", () => {
  if (soundEnabled && blockedWorld) {
    void playPreview(blockedWorld, "permission");
  } else {
    setSound(!soundEnabled);
  }
});
playButton.addEventListener("click", () => {
  if (playback) {
    stopPreview();
  } else {
    setSound(true);
    void playPreview(activeWorld, "detail");
  }
});
dialog.querySelector(".detail-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  if (playback?.origin === "detail") stopPreview();
  resetActivityPanel();
  if (gameScreen.hidden) activeCard?.focus({ preventScroll: true });
});

birthday.before(...worlds.map(renderCard));
setSound(soundEnabled);
soundToggle.hidden = false;
mountGreeting(greeting, () => document.querySelector(".brand").focus({ preventScroll: true }));
