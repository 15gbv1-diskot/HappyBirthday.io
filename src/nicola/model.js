export const levels = [
  {
    name: "Панель выдачи",
    board: ["SN.I.", "...H.", ".N...", "..I..", "H...E"].join(""),
    sequence: ["N", "I", "H"],
    buffer: 8,
    traceLimit: 0,
    advice: "Найди N, I и сердечко. На каждый шаг уйдёт одна ячейка буфера. Оставь ход для выхода.",
  },
  {
    name: "Контур доступа",
    board: ["S!#H.", ".H#.I", "..N!.", "N#I#.", ".!..E"].join(""),
    sequence: ["H", "N", "I"],
    buffer: 8,
    traceLimit: 4,
    advice: "Красный узел — ICE. Он засечёт сигнал при каждом проходе. Если обход стоит столько же ходов, выбирай обход.",
  },
  {
    name: "Резервная линия",
    board: ["SNI#E", "N#.!D", "dIR.H", ".#Hk!", "...n."].join(""),
    sequence: ["N", "I", "H", "N"],
    buffer: 12,
    traceLimit: 4,
    advice: "RAM вернёт ход. Возьми ключ для закрытой N. Если попадёшь под ICE, Daemon сбросит след: найди α, потом β.",
  },
];

export const cellCount = 5;

export function newCircuit(level) {
  const position = level.board.indexOf("S");
  return {
    position, buffer: level.buffer, trace: 0, peakTrace: 0, sequenceIndex: 0,
    key: false, daemon: 0, moves: 0, phase: "playing", collected: new Set(), path: [position],
  };
}

export function adjacent(from, to) {
  return Math.abs(Math.floor(from / cellCount) - Math.floor(to / cellCount))
    + Math.abs(from % cellCount - to % cellCount) === 1;
}

export function stepCircuit(level, state, target) {
  if (state.phase !== "playing" || target === state.position) return null;
  const tile = level.board[target];
  if (!tile || !adjacent(state.position, target)) return { moved: false, event: "distance" };
  if (tile === "#") return { moved: false, event: "wall" };
  if (tile === "E" && state.sequenceIndex < level.sequence.length) return { moved: false, event: "locked" };

  state.position = target;
  state.buffer -= 1;
  state.moves += 1;
  state.path.push(target);

  let event = "move";
  if (tile === "!") {
    state.trace += 2;
    state.peakTrace = Math.max(state.peakTrace, state.trace);
    event = "ice";
  } else if (tile === "n" && !state.key) {
    event = "encrypted";
  } else if (!state.collected.has(target)) {
    const symbol = tile === "n" ? "N" : tile;
    if (level.sequence[state.sequenceIndex] === symbol) {
      state.sequenceIndex += 1;
      state.collected.add(target);
      event = "symbol";
    } else if (tile === "R") {
      state.buffer += 1;
      state.collected.add(target);
      event = "ram";
    } else if (tile === "k") {
      state.key = true;
      state.collected.add(target);
      event = "key";
    } else if (tile === "d" && state.daemon === 0) {
      state.daemon = 1;
      state.collected.add(target);
      event = "daemonStart";
    } else if (tile === "D" && state.daemon === 1) {
      state.daemon = 2;
      state.trace = 0;
      state.collected.add(target);
      event = "daemonEnd";
    }
  }

  if (level.traceLimit && state.trace >= level.traceLimit) state.phase = "trace";
  else if (tile === "E") state.phase = "clear";
  else if (state.buffer <= 0) state.phase = "buffer";
  return { moved: true, event };
}
