const seenKey = "colaclub-birthday-greeting-2026";
const assets = "./assets/loadingScreen/";

export function mountGreeting(dialog, onClose) {
  try {
    if (localStorage.getItem(seenKey) === "seen") return;
  } catch {
    // The greeting still works when storage is disabled.
  }

  const audio = dialog.querySelector(".greeting-audio");
  const photo = dialog.querySelector(".greeting-portrait img");
  const scene = dialog.querySelector(".greeting-scene");
  const gate = dialog.querySelector(".greeting-gate");
  const start = dialog.querySelector(".greeting-play");
  const skip = dialog.querySelector(".greeting-skip");
  const status = dialog.querySelector(".greeting-status");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let photoReady = false;
  let frame;

  function showGate(message, canPlay) {
    cancelAnimationFrame(frame);
    scene.hidden = true;
    gate.hidden = false;
    status.textContent = message;
    start.disabled = !canPlay;
  }

  function reveal() {
    if (!dialog.open || audio.paused || audio.ended || scene.hidden) return;
    const progress = Math.min(1, audio.currentTime / (reducedMotion.matches ? .2 : 2.35));
    const amount = progress * progress * (3 - 2 * progress);
    scene.style.setProperty("--reveal", String(amount));
    if (progress < 1) frame = requestAnimationFrame(reveal);
  }

  function finish() {
    if (!dialog.open) return;
    cancelAnimationFrame(frame);
    scene.hidden = true;
    dialog.close();
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    try {
      localStorage.setItem(seenKey, "seen");
    } catch {
      // The calendar is available even if the preference cannot be saved.
    }
    onClose();
  }

  async function play() {
    if (!dialog.open || !photoReady) return;
    showGate("Загружаю звук…", false);
    try {
      await audio.play();
    } catch (error) {
      if (!dialog.open) return;
      showGate(
        error.name === "NotAllowedError" ? "Нажми, чтобы включить поздравление со звуком." : "Звук не загрузился. Попробуй ещё раз.",
        true,
      );
      start.focus({ preventScroll: true });
    }
  }

  audio.addEventListener("playing", () => {
    if (!dialog.open || !photoReady) return;
    const moveFocus = gate.contains(document.activeElement);
    gate.hidden = true;
    scene.hidden = false;
    if (moveFocus) skip.focus({ preventScroll: true });
    cancelAnimationFrame(frame);
    reveal();
  });
  audio.addEventListener("waiting", () => {
    if (dialog.open && !audio.paused) showGate("Загружаю звук…", false);
  });
  audio.addEventListener("pause", () => {
    if (dialog.open && !audio.ended) showGate("Поздравление на паузе.", photoReady);
  });
  audio.addEventListener("error", () => {
    if (dialog.open) showGate("Звук не загрузился. Попробуй ещё раз.", photoReady);
  });
  audio.addEventListener("ended", finish);
  start.addEventListener("click", () => {
    if (audio.error) audio.load();
    void play();
  });
  skip.addEventListener("click", finish);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    finish();
  });

  dialog.showModal();
  audio.src = assets + "sound_2026_Max.mp3";
  photo.src = assets + "photo_2026_Max.jpg";
  void photo.decode().then(() => {
    photoReady = true;
    return play();
  }, () => {
    if (dialog.open) showGate("Фото не загрузилось.", false);
  });
}
