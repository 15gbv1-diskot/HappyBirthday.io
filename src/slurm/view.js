import { hazards, lanes, upcoming } from "./model.js";

const height = 480;
const horizon = 124;
const deck = 400;
const depth = 745;
const themes = [
  { space: "#141435", glow: "#584275", edge: "#827fb4", ground: "#232c513d", planet: ["#ffe0ab", "#b3698d", "#583865"], ring: "#dcb9ad" },
  { space: "#1d1535", glow: "#653650", edge: "#9575a0", ground: "#59374b39", planet: ["#ffc98d", "#d08463", "#6d3751"], ring: "#e5aa9a" },
  { space: "#0d2540", glow: "#31566a", edge: "#6d92b6", ground: "#27435780", planet: ["#caffc6", "#6cbbad", "#365172"], ring: "#9bc5ba" },
];
const stars = Array.from({ length: 90 }, (_, i) => ({
  x: ((i * 147 + i * i * 19) % 991) / 991,
  y: ((i * 329 + i * i * 31 + 9) % 997) / 997,
  size: i % 9 === 0 ? 1.65 : .7,
  tint: i % 4 === 0 ? "#aff1ec" : i % 3 === 0 ? "#ebbcee" : "#cddaf0",
}));

export function createFlightView(canvas, redraw) {
  const ctx = canvas.getContext("2d");
  let width = 800;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio = Math.min(1.7, window.devicePixelRatio || 1);
    canvas.width = Math.round(bounds.width * ratio);
    canvas.height = Math.round(bounds.height * ratio);
    width = bounds.width / bounds.height * height;
    redraw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  function disk(color, x, y, radius) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function polygon(fill, points, outline) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  function line(color, weight, x1, y1, x2, y2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function point(lane, relative) {
    const fraction = Math.max(0, Math.min(1.16, 1 - relative / depth));
    const progress = fraction ** 1.65;
    const scale = .13 + progress * .87;
    const spread = Math.min(width * .221, 175);
    return { x: width / 2 + lane * spread * scale, y: horizon + progress * (deck - horizon), scale };
  }

  function drawPlanet(theme, index) {
    const x = width * .74;
    const y = 120;
    const radius = Math.min(79, width * .14);
    const gradient = ctx.createRadialGradient(x - radius * .44, y - radius * .42, 0, x, y, radius);
    const [rim, middle, shadow] = theme.planet;
    gradient.addColorStop(0, rim);
    gradient.addColorStop(.59, middle);
    gradient.addColorStop(1, shadow);
    if (index !== 1) {
      ctx.save();
      ctx.globalAlpha = .58;
      ctx.strokeStyle = theme.ring;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, radius * 1.73, radius * .27, -.26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    disk(gradient, x, y, radius);
    ctx.save();
    ctx.globalAlpha = .3;
    ctx.beginPath();
    ctx.arc(x, y, radius - 1, 0, Math.PI * 2);
    ctx.clip();
    for (let band = -2; band <= 2; band += 1) {
      line(rim, 2 + Math.abs(band), x - radius, y + band * 12 + radius * .23, x + radius, y + band * 12 - radius * .28);
    }
    ctx.restore();
    if (index !== 1) {
      ctx.save();
      ctx.globalAlpha = .58;
      ctx.strokeStyle = theme.ring;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, radius * 1.73, radius * .27, -.26, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }
    disk("#87aac48a", width * .20, 91, 13);
    disk("#c1d4de91", width * .20 - 3, 88, 8);
  }

  function background(theme, state) {
    const atmosphere = ctx.createLinearGradient(0, 0, 0, height);
    atmosphere.addColorStop(0, theme.space);
    atmosphere.addColorStop(.58, theme.glow);
    atmosphere.addColorStop(1, theme.space);
    ctx.fillStyle = atmosphere;
    ctx.fillRect(0, 0, width, height);
    const drift = reduced.matches ? 0 : state.distance * .043;
    for (const star of stars) {
      const y = (star.y * height + drift * star.size) % height;
      disk(star.tint, star.x * width, y, star.size);
    }
    drawPlanet(theme, state.index);
    const far1 = point(-1.6, depth);
    const far2 = point(1.6, depth);
    const near1 = point(-1.6, -78);
    const near2 = point(1.6, -78);
    polygon(theme.ground, [[far1.x, far1.y], [far2.x, far2.y], [near2.x, near2.y], [near1.x, near1.y]]);
    for (const lane of [-1.5, -.5, .5, 1.5]) {
      const a = point(lane, depth);
      const b = point(lane, -90);
      line(theme.edge, Math.abs(lane) === 1.5 ? 2 : 1, a.x, a.y, b.x, b.y);
    }
    for (let relative = 760 - drift * 10 % 160; relative >= -110; relative -= 160) {
      const a = point(-1.5, relative);
      const b = point(1.5, relative);
      line(theme.edge + "52", a.scale * 1.4, a.x, a.y, b.x, b.y);
    }
  }

  function obstacle(kind, seed, pull) {
    switch (kind) {
      case "asteroid":
        polygon("#9e7899", [[-24, 4], [-17, -15], [2, -22], [20, -13], [25, 4], [15, 15], [-10, 17]], "#f0b29d");
        polygon("#c399a8", [[-17, -15], [2, -22], [11, -7], [5, 6], [-24, 4]]);
        disk("#6f5c80", 11, 6, 5);
        break;
      case "debris":
        ctx.rotate(seed * .31);
        polygon("#ad8d81", [[-21, 12], [-23, -8], [-7, -13], [-5, 12]], "#ffe0a6");
        polygon("#767995", [[4, 17], [4, -10], [22, -13], [21, 13]], "#d1b3dc");
        line("#ffd49c", 2, -19, 3, -9, 3);
        break;
      case "pirate":
        polygon("#a45373", [[0, -30], [31, 12], [13, 18], [0, 10], [-13, 18], [-31, 12]], "#ff9bb5");
        polygon("#f29db5", [[0, -24], [8, 6], [-8, 6]]);
        disk("#ffd2ad", -19, 11, 3);
        disk("#ffd2ad", 19, 11, 3);
        break;
      case "gravity":
        disk("#694688", 0, 0, 26);
        ctx.strokeStyle = "#d7afff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 29, 12, -.46, 0, Math.PI * 2);
        ctx.stroke();
        disk("#282040", 1, 0, 12);
        line("#f6cbff", 2.3, pull * -5, -31, pull * 14, -31);
        line("#f6cbff", 2.3, pull * 14, -31, pull * 8, -37);
        break;
      case "tunnel":
        polygon("#265b74", [[-35, 18], [-29, -28], [29, -28], [35, 18]], "#8cf7ff");
        for (let bar = -12; bar <= 12; bar += 12) line("#b3ffff", 2, -21, bar, 21, bar);
        break;
      default:
        break;
    }
  }

  function ship(state) {
    const { x, y } = point(state.lane, -15);
    const glow = state.boostTimer > 0;
    ctx.save();
    ctx.translate(x, y + 7);
    if (!reduced.matches) ctx.rotate((state.steering - state.lane) * .15);
    const exhaust = ctx.createLinearGradient(0, 12, 0, glow ? 75 : 45);
    exhaust.addColorStop(0, glow ? "#e6fc91" : "#6ce9e8");
    exhaust.addColorStop(1, "#77fbff00");
    polygon(exhaust, [[-19, 11], [19, 11], [glow ? 12 : 8, glow ? 68 : 40], [glow ? -12 : -8, glow ? 68 : 40]]);
    polygon("#648792", [[-39, 8], [-24, -26], [-9, -17], [9, -17], [24, -26], [39, 8], [23, 16], [-23, 16]], "#b3ffe2");
    polygon("#edf2d6", [[0, -47], [15, -29], [20, 11], [12, 22], [-12, 22], [-20, 11], [-15, -29]], "#e1ffee");
    polygon("#408989", [[0, -39], [8, -27], [7, -14], [-7, -14], [-8, -27]], "#b8ffec");
    line("#b7d460", 5, -14, 3, 14, 3);
    line("#ebffbc", 3, -10, 17, 10, 17);
    ctx.restore();
  }

  function draw(state) {
    const theme = themes[state.index];
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    background(theme, state);
    const alert = upcoming(state);
    if (alert) {
      for (const lane of alert.lanes) {
        const near = point(lane, -27);
        const ahead = point(lane, 223);
        const color = hazards[alert.kind].color;
        line(color + "8e", 4, ahead.x, ahead.y, near.x, near.y);
      }
    }
    [...state.events].reverse().forEach(({ at, lanes, kind, pull }) => {
      const relative = at - state.distance;
      if (relative > depth || relative < -45) return;
      for (const lane of lanes) {
        const { x, y, scale } = point(lane, relative);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        obstacle(kind, at % 12, pull);
        ctx.restore();
      }
    });
    if (state.tunnel) {
      line("#a1fffa99", 3, 3, 16, 3, height - 19);
      line("#a1fffa99", 3, width - 3, 16, width - 3, height - 19);
    }
    ship(state);
    if (state.hitFlash > 0 && !reduced.matches) {
      ctx.strokeStyle = "#ffb5a2";
      ctx.globalAlpha = Math.min(.9, state.hitFlash * 2);
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, width - 8, height - 8);
      ctx.globalAlpha = 1;
    }
  }

  return { draw, dispose: () => observer.disconnect() };
}
