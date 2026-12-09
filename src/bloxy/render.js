import { floorHeight, heroSize, levels, platformPosition } from "./model.js";

const palettes = [
  { sky: "#193046", shade: "#101d2d", frame: "#2b4959", window: "#badade", lamp: "#ffd27a", steel: "#535e66", top: "#f8b952" },
  { sky: "#2a294b", shade: "#1a1b32", frame: "#434969", window: "#b9d1ef", lamp: "#cfc2fb", steel: "#5c6583", top: "#9bcfff" },
  { sky: "#224641", shade: "#112b2d", frame: "#386057", window: "#b6ebcc", lamp: "#d0ff8d", steel: "#55766c", top: "#bcdf92" },
];

export function createView(canvas, redraw) {
  const ctx = canvas.getContext("2d");
  let visible = 800;
  let camera = 0;
  let lastSection = -1;
  let lastHero;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(1.6, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    visible = width * floorHeight / height;
    redraw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function line(color, width, ...points) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }

  function text(color, size, value, x, y) {
    ctx.fillStyle = color;
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.fillText(value, x, y);
  }

  function background(palette) {
    const atmosphere = ctx.createLinearGradient(0, 0, 0, floorHeight);
    atmosphere.addColorStop(0, palette.sky);
    atmosphere.addColorStop(1, palette.shade);
    rect(atmosphere, 0, 0, visible, floorHeight);
    for (let x = -230 - (camera * .38) % 230; x < visible; x += 230) {
      rect(palette.frame, x + 24, 37, 170, 127);
      rect("#101b28", x + 29, 42, 160, 117);
      ctx.globalAlpha = .38;
      rect(palette.window, x + 33, 46, 152, 109);
      rect(palette.sky, x + 33, 112, 38, 43);
      rect(palette.sky, x + 75, 96, 29, 59);
      rect(palette.sky, x + 111, 121, 34, 34);
      ctx.globalAlpha = 1;
      rect(palette.frame, x + 80, 44, 5, 113);
      rect(palette.frame, x + 133, 44, 5, 113);
      rect(palette.frame, x + 31, 98, 155, 4);
      rect("#122033", x + 206, 0, 13, 420);
      line("#23384c", 2, x + 208, 0, x + 208, 420);
      rect(palette.frame, x + 40, 211, 132, 62);
      rect(palette.shade, x + 44, 215, 124, 54);
      for (let i = 0; i < 7; i++) rect(palette.frame, x + 55 + i * 15, 224, 7, 37);
      rect(palette.lamp, x + 74, 20, 72, 4);
    }
    rect(palette.frame, 0, 11, visible, 6);
    rect("#110e20", 0, 379, visible, 41);
    rect("#d27743", 0, 400, visible, 2);
    for (let x = -(camera * .68) % 26; x < visible; x += 26) {
      line("#d67a4938", 5, x, 402, x + 15, floorHeight);
    }
  }

  function drawPlatform(platform, index, run, palette) {
    const { x, y, width } = platformPosition(platform, run.sectionTime);
    if (x + width < camera - 35 || x > camera + visible + 35) return;
    const crack = run.cracks.get(index);
    if (crack && crack <= run.sectionTime) {
      const fall = (run.sectionTime - crack) * 148;
      if (fall < 74) {
        ctx.globalAlpha = .6 - fall / 145;
        rect(palette.steel, x + 4, y + fall, width - 8, 8);
        ctx.globalAlpha = 1;
      }
      return;
    }
    if (platform.type === "slide") {
      line("#adb8bd8c", 3, platform.x - platform.detail - 10, y + 22, platform.x + width + platform.detail + 10, y + 22);
    } else if (platform.type === "lift") {
      const axle = x + width / 2;
      line("#adb8bd8c", 5, axle - 5, platform.y - platform.detail - 15, axle - 5, platform.y + platform.detail + 27);
      line("#adb8bd8c", 5, axle + 5, platform.y - platform.detail - 15, axle + 5, platform.y + platform.detail + 27);
    }
    const border = platform.type === "fragile" ? "#ff9d67" : platform.type === "spring" ? "#99f2ae" : palette.top;
    rect("#0d1722", x + 3, y + 4, width + 1, 21);
    rect(palette.steel, x, y, width, 16);
    rect(border, x, y, width, 4);
    for (let bolt = x + 8; bolt < x + width - 5; bolt += 29) rect("#859293", bolt, y + 8, 3, 3);
    if (platform.type === "belt") {
      rect("#14212e", x + 3, y + 4, width - 6, 8);
      const sign = Math.sign(platform.detail);
      const drift = ((run.sectionTime * platform.detail) % 18 + 18) % 18;
      for (let arrow = x + 7 + drift; arrow < x + width - 7; arrow += 18) {
        line(border, 1.8, arrow - 3 * sign, y + 5, arrow + 2 * sign, y + 8, arrow - 3 * sign, y + 11);
      }
    } else if (platform.type === "fragile") {
      for (let split = x + 18; split < x + width - 10; split += 31) {
        line(crack ? "#ff6948" : "#b87b6c", crack ? 2.8 : 1.5, split, y + 1, split - 3, y + 5, split + 5, y + 9, split + 2, y + 14);
      }
    } else if (platform.type === "spring") {
      for (let coil = x + 15; coil < x + width - 4; coil += 29) {
        line("#99f2ae", 2.25, coil - 5, y + 13, coil + 4, y + 10, coil - 5, y + 7, coil + 4, y + 4);
      }
    }
  }

  function can(x, y, time) {
    y += reduced.matches ? 0 : Math.sin(time * 5) * 4;
    const shine = ctx.createRadialGradient(x, y, 4, x, y, 35);
    shine.addColorStop(0, "#ffe9a575");
    shine.addColorStop(1, "#ffe9a500");
    rect(shine, x - 36, y - 36, 72, 72);
    rect("#fca82f", x - 10, y - 15, 20, 30);
    rect("#ffde75", x - 8, y - 17, 16, 3);
    rect("#ffecc8", x - 8, y + 14, 16, 2);
    rect("#a24424", x + 5, y - 13, 4, 26);
    text("#262129", 13, "B", x - 5, y + 4);
  }

  function avatar(hero, time, flash) {
    const running = Math.abs(hero.vx) > 17 && hero.ground !== null;
    const stride = running ? Math.sin(time * 29) * 3.8 : 0;
    const airborne = hero.ground === null;
    const bend = airborne ? hero.vy < 0 ? 2 : -1 : 0;
    ctx.save();
    ctx.translate(hero.x + heroSize.width / 2, hero.y + heroSize.height);
    ctx.scale(hero.face, 1);
    if (flash) {
      const glow = ctx.createRadialGradient(0, -22, 5, 0, -22, 43);
      glow.addColorStop(0, "#ffc85aa2");
      glow.addColorStop(1, "#ffc85a00");
      rect(glow, -44, -66, 88, 88);
    }
    rect("#16263d", -11 + stride, -13 + bend, 9, 12);
    rect("#213958", 1 - stride, -13 - bend, 9, 12);
    rect("#ecebde", -12 + stride, -4 + bend, 12, 4);
    rect("#dbd8cb", stride * -1, -4 - bend, 13, 4);
    rect("#674b36", -16, -24 - bend, 5, 12);
    rect("#282835", -12, -30, 25, 18);
    rect("#3b73d9", -10, -29, 21, 17);
    rect("#c1d9ff", -7, -27, 4, 7);
    rect("#f3ba83", 11, -23 + bend, 5, 11);
    rect("#f0ba87", -7, -41, 16, 13);
    rect("#25263a", -8, -43, 18, 5);
    rect("#25263a", 3, -39, 10, 3);
    rect("#3b2420", 5, -35, 2, 2);
    ctx.restore();
  }

  function draw(run, boostUntil = 0) {
    const level = levels[run.section];
    const palette = palettes[run.section];
    const hero = run.hero;
    const scale = canvas.height / floorHeight;
    if (!scale) return;
    const focus = Math.max(0, Math.min(level.width - visible, hero.x - visible * .39));
    camera = run.section !== lastSection || hero !== lastHero || reduced.matches
      ? focus : camera + (focus - camera) * .17;
    lastSection = run.section;
    lastHero = hero;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    background(palette);
    ctx.save();
    ctx.translate(-camera, 0);

    if (level.lowGravity) {
      const { x, width } = level.lowGravity;
      rect("#a6ffce12", x, 22, width, 352);
      line("#8fbcae6e", 1, x, 22, x, 374);
      for (let marker = x + 16; marker < x + width; marker += 64) {
        line("#a1ffda46", 2, marker - 4, 108, marker, 103, marker + 4, 108);
      }
      text("#c4f4d8", 12, "НИЗКАЯ ГРАВИТАЦИЯ", x + 13, 77);
    }
    level.platforms.forEach((platform, index) => drawPlatform(platform, index, run, palette));
    const checkpointY = level.platforms[0].y;
    rect("#bed4e0", 22, checkpointY - 44, 2, 44);
    rect("#83b7e5", 24, checkpointY - 44, 21, 13);
    rect("#ebf7ff", 26, checkpointY - 42, 4, 4);
    rect("#ebf7ff", 30, checkpointY - 38, 4, 4);
    if (level.switch) {
      const { x, y } = level.switch;
      rect("#162339", x - 9, y - 27, 18, 27);
      rect(run.gateOpen ? "#c4ffe1" : "#78daae", x - 10, y - 35, 20, 10);
      text("#cdffe0", 9, run.gateOpen ? "ОТКР." : "КНОПКА", x - 17, y - 42);
      if (!run.gateOpen) {
        rect("#384157", level.gate.x, 0, level.gate.width, 347);
        for (let mark = 15; mark < 347; mark += 20) rect("#e7a65a", level.gate.x + 2, mark, 9, 4);
      }
    }
    const top = level.platforms.at(-1).y;
    rect("#e4c384", level.goal, top - 69, 3, 67);
    rect(palette.top, level.goal + 3, top - 67, 45, 25);
    text("#242333", 17, "→", level.goal + 14, top - 49);
    if (!run.collected.has(run.section)) can(level.can.x, level.can.y, run.sectionTime);
    avatar(hero, run.sectionTime, run.time < boostUntil);
    ctx.restore();
  }

  function celebrate() {
    ctx.save();
    ctx.setTransform(canvas.width / visible, 0, 0, canvas.height / floorHeight, 0, 0);
    for (let i = 0; i < 56; i++) {
      rect(["#ffd57f", "#84eac8", "#eb8e74", "#b2cbff"][i % 4], (i * 73 + 19) % visible, (i * 53 + 21) % floorHeight, 5, 3);
    }
    ctx.restore();
  }

  return { draw, celebrate, dispose: () => observer.disconnect() };
}
