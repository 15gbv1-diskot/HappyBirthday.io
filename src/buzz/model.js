export const initialCash = 140;
export const caseSize = 3;
export const catalog = [
  { name: "Buzz Cola", icon: "can", cost: 4, prices: [6, 8, 11], shelf: 5, chilled: true },
  { name: "Пончики", icon: "donut", cost: 3, prices: [5, 7, 9], shelf: 4 },
  { name: "Чипсы", icon: "chips", cost: 3, prices: [5, 7, 9], shelf: 4 },
  { name: "Апельсиновый сок", icon: "juice", cost: 4, prices: [6, 8, 10], shelf: 4, chilled: true },
];

export const profiles = {
  normal: { name: "Сосед", patience: 15, maxTier: 1, line: "Забегу домой по пути. Сейчас бы перекусить." },
  rush: { name: "Торопится", patience: 9, maxTier: 2, line: "Автобус через минуту!" },
  saver: { name: "Экономит", patience: 13, maxTier: 0, line: "Я специально за скидкой." },
  bulk: { name: "Большой заказ", patience: 19, maxTier: 1, line: "Возьму на всю компанию." },
};

const need = (time, kind, ...items) => ({ time, kind, items });
const problem = (time, kind, product, window) => ({ time, kind, product, window });

export const periods = [
  {
    name: "Утро", duration: 54, forecast: "Школьная перемена. Запасись пончиками и соком. Покупатели со скидочными купонами сперва смотрят на цену.",
    customers: [
      need(2, "normal", 1, 3), need(7, "saver", 1, 1), need(13, "rush", 3),
      need(16, "normal", 0), need(22, "bulk", 1, 1, 3), need(27, "rush", 2),
      need(35, "saver", 3, 1), need(42, "normal", 1, 2), need(48, "normal", 3),
    ],
    events: [problem(18, "theft", 2, 8)],
  },
  {
    name: "Обед", duration: 57, forecast: "На улице жара. За Buzz Cola придут чаще, а по акции некоторые возьмут ещё одну банку.",
    customers: [
      need(2, "normal", 0), need(7, "rush", 0, 0), need(12, "saver", 0, 0),
      need(15, "bulk", 0, 0, 2), need(21, "normal", 3), need(27, "rush", 0),
      need(31, "normal", 0, 1), need(39, "bulk", 0, 3, 3), need(47, "saver", 0, 2), need(51, "normal", 0),
    ],
    events: [problem(20, "fridge", 0, 10), problem(39, "theft", 0, 7)],
  },
  {
    name: "Вечер", duration: 56, forecast: "Все идут к друзьям смотреть матч. Чипсы, Buzz Cola и большие заказы. Часть покупателей побежит за первым свистком.",
    customers: [
      need(2, "bulk", 2, 2, 0), need(8, "rush", 2, 0), need(12, "normal", 2),
      need(15, "saver", 2, 2), need(21, "rush", 0, 0), need(27, "normal", 1, 2),
      need(33, "bulk", 2, 2, 3), need(39, "rush", 2), need(46, "normal", 0, 2), need(50, "bulk", 0, 1, 2),
    ],
    events: [problem(13, "theft", 2, 8), problem(39, "theft", 0, 7)],
  },
];

export function newShop(variant = 0) {
  return {
    phase: "plan", period: 0, cash: initialCash, revenue: 0, spent: 0, served: 0, lost: 0, stolen: 0,
    spoiled: 0, prevented: 0, stock: catalog.map(() => ({ shelf: 0, back: 0, tier: 1 })),
    queue: [], elapsed: 0, issue: null, job: null, note: "", summary: null, variant,
    tracking: { revenue: 0, served: 0, lost: 0, stolen: 0, spoiled: 0 },
  };
}

export const profit = (state) => state.revenue - state.spent;
export const unitPrice = (state, index) => catalog[index].prices[state.stock[index].tier];

export function buyCase(state, index) {
  const definition = catalog[index];
  if (!definition || state.phase !== "plan") return false;
  const price = definition.cost * caseSize;
  const product = state.stock[index];
  if (state.cash < price || product.back + product.shelf + caseSize > 21) return false;
  state.cash -= price;
  state.spent += price;
  product.back += caseSize;
  state.note = `На склад поступило: ${definition.name} ×${caseSize}.`;
  return true;
}

export function setPrice(state, index, tier) {
  if (state.phase !== "plan" || !state.stock[index] || ![0, 1, 2].includes(tier)) return false;
  state.stock[index].tier = tier;
  return true;
}

function fillShelf(state, index) {
  const product = state.stock[index];
  const amount = Math.min(product.back, catalog[index].shelf - product.shelf);
  product.back -= amount;
  product.shelf += amount;
  return amount;
}

export function startPeriod(state) {
  if (state.phase !== "plan") return false;
  state.phase = "serve";
  state.elapsed = state.customerIndex = state.incidentIndex = 0;
  state.queue = [];
  state.issue = state.job = null;
  state.incidents = periods[state.period].events.map((item, index) => {
    if (!state.variant) return item;
    const offset = (state.variant + state.period * 3 + index * 2) % 5 - 2;
    const product = item.kind === "theft" && offset < 0 ? (item.product + 1) % catalog.length : item.product;
    return { ...item, time: item.time + offset, product };
  });
  state.tracking = { revenue: state.revenue, served: state.served, lost: state.lost, stolen: state.stolen, spoiled: state.spoiled };
  catalog.forEach((_, index) => fillShelf(state, index));
  state.note = "Магазин открыт. Первый заказ появится у кассы.";
  return true;
}

function restoreBag(state, order) {
  if (!order.bag) return;
  order.items.forEach((count, i) => {
    const front = Math.min(count, catalog[i].shelf - state.stock[i].shelf);
    state.stock[i].shelf += front;
    state.stock[i].back += count - front;
  });
}

function shipment(state, arrival, id) {
  const profile = profiles[arrival.kind];
  const items = catalog.map(() => 0);
  for (const index of arrival.items) {
    if (state.stock[index].tier <= profile.maxTier) items[index] += 1;
  }
  if (state.period === 1 && state.stock[0].tier === 0 && items[0] && (arrival.kind === "saver" || arrival.kind === "bulk")) items[0] += 1;
  if (items.every((amount) => amount === 0) || state.queue.length >= 5) {
    state.lost += 1;
    state.note = items.every((amount) => amount === 0)
      ? "Покупатель ушёл: цены выше его бюджета."
      : "Очередь выросла. Новый покупатель решил уйти.";
    return;
  }
  state.queue.push({ kind: arrival.kind, id, items, until: state.elapsed + profile.patience, bag: false });
}

export function orderProblem(state) {
  const order = state.queue[0];
  if (!order) return "";
  if (order.bag) return "";
  if (state.issue?.kind === "fridge" && order.items.some((count, i) => count && catalog[i].chilled)) return "Холодильник отключён.";
  const empty = catalog.filter((_, i) => order.items[i] > state.stock[i].shelf).map(({ name }) => name);
  return empty.length ? `Пополнить полку: ${empty.join(", ")}.` : "";
}

export function orderValue(state, order) {
  return order.items.reduce((total, count, i) => total + count * unitPrice(state, i), 0);
}

export function packOrder(state) {
  const order = state.queue[0];
  if (state.phase !== "serve" || state.job || !order || order.bag || orderProblem(state)) return false;
  order.items.forEach((count, i) => { state.stock[i].shelf -= count; });
  order.bag = true;
  state.note = "Заказ собран. Пробей чек.";
  return true;
}

export function sellOrder(state) {
  const front = state.queue[0];
  if (state.phase !== "serve" || state.job || !front?.bag) return false;
  state.queue.shift();
  const total = orderValue(state, front);
  state.cash += total;
  state.revenue += total;
  state.served += 1;
  state.note = `Чек пробит. +${total} в кассу.`;
  return true;
}

export function turnAway(state) {
  if (state.phase !== "serve" || state.job || !state.queue.length) return false;
  restoreBag(state, state.queue.shift());
  state.lost += 1;
  state.note = "Заказ пропущен. Очередь продвинулась.";
  return true;
}

export function restock(state, index) {
  const product = state.stock[index];
  if (state.phase !== "serve" || state.job || !product?.back || product.shelf >= catalog[index].shelf) return false;
  state.job = { kind: "shelf", index, until: state.elapsed + 1.15 };
  state.note = `Апужик пополняет полку: ${catalog[index].name}.`;
  return true;
}

export function handleIssue(state) {
  const issue = state.issue;
  if (state.phase !== "serve" || state.job || !issue) return false;
  const seconds = issue.kind === "theft" ? 2.2 : 2.8;
  state.job = { kind: issue.kind, issue, until: state.elapsed + seconds };
  state.note = issue.kind === "theft" ? "Апужик проверяет зал." : "Апужик ремонтирует холодильник.";
  return true;
}

function completeAction(state) {
  const job = state.job;
  state.job = null;
  if (job.kind === "shelf") {
    const count = fillShelf(state, job.index);
    state.note = `На полку добавлено: ${catalog[job.index].name} ×${count}.`;
  } else if (state.issue === job.issue) {
    state.issue = null;
    if (job.kind === "theft") state.prevented += 1;
    state.note = job.kind === "theft" ? "Посетитель вернул товар на полку." : "Холодильник снова работает.";
  }
}

function expireIssue(state) {
  const issue = state.issue;
  const product = state.stock[issue.product];
  const loss = Math.min(product.shelf, issue.kind === "theft" ? 2 : 3);
  product.shelf -= loss;
  state.issue = null;
  if (issue.kind === "theft") {
    state.stolen += loss;
    state.note = loss ? `Пропажа с полки: ${catalog[issue.product].name} ×${loss}.` : "У посетителя ничего не оказалось.";
  } else {
    state.spoiled += loss;
    state.note = loss ? `Холодильник запустился, но списано банок: ${loss}.` : "Холодильник запустился. Потерь нет.";
  }
}

function closePeriod(state) {
  for (const order of state.queue) restoreBag(state, order);
  state.lost += state.queue.length;
  state.queue = [];
  if (state.issue) expireIssue(state);
  state.job = null;
  state.summary = Object.fromEntries(Object.entries(state.tracking).map(([field, amount]) => [field, state[field] - amount]));
  state.phase = "report";
}

export function advanceShop(state, dt) {
  if (state.phase !== "serve") return;
  const stage = periods[state.period];
  state.elapsed += dt;
  if (state.job && state.elapsed >= state.job.until && (!state.job.issue || state.job.until <= state.job.issue.until)) completeAction(state);
  if (state.issue && state.elapsed >= state.issue.until) expireIssue(state);
  if (state.job && state.elapsed >= state.job.until) completeAction(state);

  while (state.incidents[state.incidentIndex]?.time <= state.elapsed) {
    const item = state.incidents[state.incidentIndex++];
    state.issue = { ...item, until: state.elapsed + item.window };
    state.note = item.kind === "theft" ? "Подозрительное движение у полки." : "Холодильник остановился.";
  }
  while (stage.customers[state.customerIndex]?.time <= state.elapsed) {
    const index = state.customerIndex++;
    shipment(state, stage.customers[index], index);
  }
  state.queue = state.queue.filter((order) => {
    if (order.until > state.elapsed) return true;
    restoreBag(state, order);
    state.lost += 1;
    state.note = "Покупатель не дождался кассы.";
    return false;
  });
  if (state.elapsed >= stage.duration || (state.customerIndex === stage.customers.length && !state.queue.length && !state.issue)) closePeriod(state);
}

export function nextPeriod(state) {
  if (state.phase !== "report" || state.period + 1 >= periods.length) return false;
  state.period += 1;
  state.phase = "plan";
  state.elapsed = 0;
  state.note = "";
  state.summary = null;
  return true;
}
