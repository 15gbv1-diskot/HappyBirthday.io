import { blocks, buildings, columns, contracts, deliveryRadius, parkingCones, rows, world } from "./model.js";

const palettes = [
  ["#945d87", "#d096ad", "#544161"], ["#457e89", "#8ccbc2", "#2f556c"],
  ["#977049", "#d8af80", "#625264"], ["#785883", "#b99ac9", "#544165"],
];
const trafficColors = ["#9f82d0", "#f0ac72", "#8dc6ad", "#78afde"];

function box(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function stroke(ctx, color, width, ...points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

function dot(ctx, color, x, y, radius) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function label(ctx, color, size, value, x, y) {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.fillText(value, x, y);
}

function palm(ctx, x, y, seed) {
  stroke(ctx, "#171e3372", 5, x, y, x + 17, y + 20);
  dot(ctx, "#355d63", x, y, 4);
  for (let i = 0; i < 6; i++) {
    const theta = i * Math.PI / 3 + seed;
    const vector = [Math.cos(theta), Math.sin(theta)];
    stroke(ctx, i % 2 ? "#477b74" : "#51a18d", 3.3, x, y, x + vector[0] * 11, y + vector[1] * 11 - 3, x + vector[0] * 17, y + vector[1] * 17);
  }
}

function cityTexture() {
  const city = document.createElement("canvas");
  city.width = world.width;
  city.height = world.height;
  const ctx = city.getContext("2d");
  const base = ctx.createLinearGradient(0, 0, world.width, world.height);
  base.addColorStop(0, "#564b66");
  base.addColorStop(.7, "#59485e");
  base.addColorStop(1, "#8c6474");
  box(ctx, base, 0, 0, world.width, world.height);
  box(ctx, "#c09184", 1541, 0, 65, world.height);
  const sea = ctx.createLinearGradient(1580, 0, world.width, 0);
  sea.addColorStop(0, "#7ca2a3");
  sea.addColorStop(1, "#336a87");
  box(ctx, sea, 1580, 0, world.width - 1580, world.height);
  for (let y = 16; y < world.height; y += 42) stroke(ctx, "#b8d7ce80", 1.4, 1583, y, 1605, y + 4, 1622, y + 2);
  const road = world.road / 2;
  for (const x of columns) {
    box(ctx, "#bb85937c", x - road - 6, 0, world.road + 12, world.height);
    box(ctx, "#333647", x - road, 0, world.road, world.height);
  }
  for (const y of rows) {
    box(ctx, "#333647", 0, y - road, 1541, world.road);
  }
  for (const [i, x] of columns.entries()) {
    for (let y = 0; y + 14 < world.height; y += 30) {
      if (rows.some((row) => Math.abs(row - y - 7) < 70)) continue;
      box(ctx, "#d5b48d91", x - 1, y, 2, 14);
    }
    for (const y of rows) {
      for (let j = -4; j <= 4; j += 1) {
        box(ctx, "#ece5db73", x + j * 7 - 2, y + 50, 4, 8);
        if (i !== columns.length - 1) box(ctx, "#ece5db73", x + 50, y + j * 7 - 2, 8, 4);
      }
    }
  }
  for (const y of rows) {
    for (let x = 0; x + 15 < 1530; x += 31) {
      if (columns.some((column) => Math.abs(column - x - 7) < 70)) continue;
      box(ctx, "#d5b48d91", x, y - 1, 15, 2);
    }
  }
  for (const block of blocks) {
    const { x, y, w, h, park } = block;
    box(ctx, "#b2839192", x, y, w, h);
    if (park) {
      box(ctx, "#495662", x + 10, y + 10, w - 20, h - 20);
      ctx.setLineDash([9, 8]);
      stroke(ctx, "#d79a87", 2, x + 20, y + h - 24, x + w - 18, y + 24);
      ctx.setLineDash([]);
      for (let i = 18; i < w - 20; i += 18) box(ctx, "#d8cbbd77", x + i, y + 14, 1, 22);
      label(ctx, "#e4c9ac", 10, "ПАРКОВКА", x + 14, y + h - 10);
    }
    palm(ctx, x + w - 7, y + h - 4, 1.4);
    palm(ctx, x + 6, y + 4, .45);
  }
  for (const { x, y, w, h, paint } of buildings) {
    const [roof, rim, shadow] = palettes[paint];
    box(ctx, "#20182d79", x + 9, y + 10, w + 5, h + 5);
    box(ctx, shadow, x - 2, y - 2, w + 4, h + 4);
    box(ctx, roof, x, y, w, h);
    box(ctx, rim, x + 4, y + 4, w - 8, 3);
    box(ctx, rim, x + 4, y + 4, 3, h - 8);
    box(ctx, shadow, x + w * .18, y + h * .22, w * .43, 16);
    for (let l = 0; l < 4; l++) box(ctx, "#d7d1d56e", x + w * .21, y + h * .23 + l * 3, w * .34, 1);
    const tint = paint % 2 ? "#8de1c7" : "#ffc3aa";
    box(ctx, tint, x + 6, y + h - 8, w - 12, 3);
    box(ctx, "#26273b65", x + 9, y + h - 5, w - 18, 3);
  }
  for (let y = 30; y < world.height; y += 81) palm(ctx, 1553, y, y * .025);
  for (let y = 8; y < world.height; y += 18) box(ctx, "#ddaa91", 1545, y, 4, 11);
  return city;
}

function driver(ctx, car, color, siren = false, main = false, age = 0) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  box(ctx, "#1115216b", -19, -9, 45, 26);
  const length = main ? 48 : 40;
  box(ctx, "#1c2031", -length / 2 - 1, -12, length + 2, 24);
  box(ctx, color, -length / 2, -10, length, 20);
  box(ctx, "#243448", 0, -8, 9, 16);
  box(ctx, "#b9d1da80", 6, -8, 2, 16);
  box(ctx, "#353951", -14, -8, 5, 16);
  box(ctx, "#ffdfaf", length / 2 - 3, -9, 3, 5);
  box(ctx, "#ffdfaf", length / 2 - 3, 4, 3, 5);
  box(ctx, "#ff8c80", -length / 2, -9, 3, 5);
  box(ctx, "#ff8c80", -length / 2, 4, 3, 5);
  if (siren) {
    const flash = Math.floor(age * 8) % 2;
    box(ctx, flash ? "#ff8b89" : "#9c526f", -4, -7, 5, 6);
    box(ctx, flash ? "#4c6dac" : "#81ddff", -4, 1, 5, 6);
  } else if (main) {
    box(ctx, "#fff0ce", -13, -2, 9, 3);
  }
  ctx.restore();
}

export function createCityView(canvas, radar, redraw) {
  const ctx = canvas.getContext("2d");
  const map = radar.getContext("2d");
  const city = cityTexture();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let x = 0;
  let y = 0;
  let lastCar;
  let visible = 900;
  const visibleHeight = 475;

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const dpi = Math.min(1.7, window.devicePixelRatio || 1);
    canvas.width = Math.round(bounds.width * dpi);
    canvas.height = Math.round(bounds.height * dpi);
    visible = bounds.width / bounds.height * visibleHeight;
    redraw();
  }
  const size = new ResizeObserver(resize);
  size.observe(canvas);

  function drawRadar(state) {
    map.setTransform(radar.width / world.width, 0, 0, radar.height / world.height, 0, 0);
    box(map, "#1e2940", 0, 0, world.width, world.height);
    for (const street of columns) box(map, "#627085", street - 16, 0, 32, world.height);
    for (const street of rows) box(map, "#627085", 0, street - 16, 1541, 32);
    box(map, "#435f7a", 1568, 0, world.width - 1568, world.height);
    if (state.roadblock) box(map, state.blocked ? "#ff977f" : "#ffd299", state.roadblock.x - 12, state.roadblock.y - 12, state.roadblock.w + 24, state.roadblock.h + 24);
    if (state.phase !== "escape") {
      const { x, y } = contracts[state.index];
      dot(map, "#b4f1be", x, y, 34);
    }
    for (const cop of state.cops) {
      if (cop.engaged) dot(map, "#ff9d9a", cop.x, cop.y, 22);
    }
    dot(map, "#fff2cc", state.car.x, state.car.y, 27);
  }

  function draw(state) {
    const arc = reduce.matches ? 0 : .125;
    const cx = state.car.x - visible * .5 + Math.cos(state.car.angle) * 55;
    const cy = state.car.y - visibleHeight * .5 + Math.sin(state.car.angle) * 55;
    const desiredX = Math.max(0, Math.min(world.width - visible, cx));
    const desiredY = Math.max(0, Math.min(world.height - visibleHeight, cy));
    x = lastCar === state.car && arc ? x + (desiredX - x) * arc : desiredX;
    y = lastCar === state.car && arc ? y + (desiredY - y) * arc : desiredY;
    lastCar = state.car;
    const scale = canvas.height / visibleHeight;
    ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
    ctx.drawImage(city, 0, 0);
    parkingCones.forEach(({ x, y }, index) => {
      if (state.cones.has(index)) return;
      box(ctx, "#654557", x - 5, y - 4, 10, 9);
      dot(ctx, "#f7ab73", x, y, 4);
      dot(ctx, "#fff0bc", x, y - 1, 1.5);
    });

    if (state.roadblock) {
      const b = state.roadblock;
      if (state.blocked) {
        box(ctx, "#f5a46f", b.x, b.y, b.w, b.h);
        if (b.w > b.h) {
          for (let offset = 0; offset < b.w; offset += 12) box(ctx, "#785a69", b.x + offset, b.y, 5, b.h);
        } else {
          for (let offset = 0; offset < b.h; offset += 12) box(ctx, "#785a69", b.x, b.y + offset, b.w, 5);
        }
      } else {
        ctx.strokeStyle = "#ffca9b";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(b.x - 5, b.y - 5, b.w + 10, b.h + 10);
        ctx.setLineDash([]);
      }
    }
    if (state.phase !== "escape") {
      const goal = contracts[state.index];
      const pulse = reduce.matches ? 0 : Math.sin(state.age * 4) * 2.5;
      dot(ctx, "#92efd127", goal.x, goal.y, deliveryRadius);
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, deliveryRadius + pulse, 0, Math.PI * 2);
      ctx.strokeStyle = state.waiting ? "#ffb48e" : "#b4f1be";
      ctx.lineWidth = 3;
      ctx.stroke();
      label(ctx, "#f5ffe7", 12, "eCOLA", goal.x - 20, goal.y + 5);
      ctx.font = "800 13px system-ui, sans-serif";
      const length = ctx.measureText(goal.address).width;
      box(ctx, "#24273bde", goal.x - length / 2 - 7, goal.y - deliveryRadius - 22, length + 14, 19);
      label(ctx, "#cefada", 13, goal.address, goal.x - length / 2, goal.y - deliveryRadius - 8);
    }
    for (const car of state.traffic) driver(ctx, car, trafficColors[car.index]);
    for (const cop of state.cops) driver(ctx, cop, cop.engaged ? "#8bb4e6" : "#8596ad", Boolean(cop.engaged), false, state.time);
    const main = state.car;
    if (state.boosting || state.slip) {
      const distance = state.boosting ? 44 : 26;
      stroke(ctx, state.boosting ? "#fbc497" : "#e0c4d366", 4, main.x - Math.cos(main.angle) * 19, main.y - Math.sin(main.angle) * 19,
        main.x - Math.cos(main.angle) * distance, main.y - Math.sin(main.angle) * distance);
    }
    driver(ctx, main, state.incident > .3 ? "#ffb67e" : "#ea746d", false, true);
    drawRadar(state);
  }

  return { draw, dispose: () => size.disconnect() };
}
