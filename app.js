"use strict";

const worlds = [
  {
    world: "Fallout", drink: "Nuka-Cola", tab: "Fallout", cat: "Fallout", label: "Nuka-Cola",
    description: "Кот из Убежища уже выставил свой большой палец. Самое время открыть Nuka-Cola и устроить привал.",
    sound: "Fallout.mp3",
  },
  {
    world: "Grand Theft Auto 6", drink: "eCola", tab: "gta6", cat: "GTA6", label: "eCola",
    description: "Розовый закат, пальмы и банка eCola со льдом. Кот уже надел очки и занял лучшее место.",
    sound: "GTA6.mp3",
  },
  {
    world: "Roblox", drink: "Bloxy Cola", tab: "Roblox", cat: "Roblox", label: "Bloxy Cola",
    description: "Квадратные лапы пригодились. Кот собрал банку по блоку и готов поделиться добычей.",
    sound: "Roblox.mp3",
  },
  {
    world: "Cyberpunk 2077", drink: "NiCola", tab: "Cyberpunk2077", cat: "Cyberpunk2077", label: "NiCola",
    description: "Найт-Сити уже зажёг вывески. Пока кот настраивает хромированную лапу, доставай NiCola.",
    sound: "Cyberpunk2077.mp3",
  },
  {
    world: "Team Fortress 2", drink: "Bonk! Atomic Punch", tab: "TeamFortress2", cat: "TeamFortress2", label: "Bonk! Atomic Punch",
    description: "Кот-разведчик забрал Bonk! со склада и уже рвётся с места. Успей открыть банку первым.",
    sound: "TeamFortress2.mp3",
  },
  {
    world: "Симпсоны", drink: "Buzz Cola", tab: "Simpsons", cat: "Simpsons", label: "Buzz Cola",
    description: "Кот из Спрингфилда занял диван. Принеси Buzz Cola и устраивайся рядом.",
    sound: "simpsons.mp3",
  },
  {
    world: "Футурама", drink: "Slurm", tab: "Futurama", cat: "Futurama", label: "slurm",
    description: "Кот из службы доставки привёз партию Slurm. Банка доехала целой, хоть маршрут и пролегал через космос.",
    sound: "futurama.mp3",
  },
];

const cardTemplate = document.querySelector("#card-template");
const birthday = document.querySelector(".birthday");
const dialog = document.querySelector(".detail");
const soundToggle = document.querySelector(".sound-toggle");
const soundLabel = soundToggle.querySelector(".sound-label");
const playButton = document.querySelector(".play-preview");
const status = document.querySelector(".audio-status");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const audio = new Audio();
audio.volume = .65;

let activeWorld;
let activeCard;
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
  card.querySelector(".card-art").src = asset("tab", `tab_${world.tab}`);
  card.querySelector(".card-cat").src = asset("character", world.cat);
  card.querySelector(".card-number").textContent = index + 1;
  card.querySelector(".card-title").textContent = world.drink;
  card.querySelector(".card-world").textContent = world.world;
  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" && soundEnabled && !dialog.open) {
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
  activeWorld = world;
  activeCard = card;
  dialog.querySelector(".detail-world").textContent = `${index + 1} / ${world.world}`;
  dialog.querySelector("#detail-title").textContent = world.drink;
  dialog.querySelector(".detail-description").textContent = world.description;
  const label = dialog.querySelector(".detail-label");
  label.src = asset("sodacan", world.label);
  label.alt = `Этикетка ${world.drink}`;
  dialog.querySelector(".detail-cat").src = asset("character", world.cat);
  status.textContent = "";
  updatePlayButton();
  dialog.showModal();
  if (soundEnabled) void playPreview(world, "detail");
}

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
  activeCard?.focus({ preventScroll: true });
});

birthday.before(...worlds.map(renderCard));
setSound(soundEnabled);
soundToggle.hidden = false;
