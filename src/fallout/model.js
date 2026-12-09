export const residents = [
  { name: "Искра", role: "Механик", specialty: "power", color: "amber" },
  { name: "Мята", role: "Ботаник", specialty: "food", color: "mint" },
  { name: "Капля", role: "Техник", specialty: "water", color: "blue" },
  { name: "След", role: "Разведчик", specialty: "outside", color: "coral" },
];
export const resources = ["Вода", "Еда", "Энергия"];
export const productionRooms = ["water", "food", "power"];
export const rooms = {
  water: "Водоочистка", food: "Гидропоника", power: "Генераторная", workshop: "Мастерская", outside: "Вылазка",
};
export const days = [
  {
    title: "Закрываем дверь",
    briefing: "У каждого свой профиль. Капля даёт больше воды, Мята — еды, Искра — энергии. След знает, где искать припасы.",
    output: [4, 4, 3], upkeep: [4, 4, 3],
    routes: [{ name: "Старая станция", loot: [2, 1, 0], fatigue: false }, { name: "Подземный склад", loot: [2, 2, 2], fatigue: true }],
  },
  {
    title: "Первый урожай",
    briefing: "Гидропоника даёт больше еды. Пока она работает, можно пополнить топливо снаружи.",
    output: [4, 5, 3], upkeep: [4, 4, 3],
    routes: [{ name: "Склад топлива", loot: [0, 0, 3], fatigue: false }, { name: "Дальняя заправка", loot: [1, 0, 5], fatigue: true }],
  },
  {
    title: "Засор фильтра",
    briefing: "Фильтр пропускает половину воды. Назначь кого-нибудь в мастерскую, чтобы поднять выработку, или пополни запас вылазкой.",
    output: [2, 4, 3], upkeep: [4, 4, 3],
    routes: [{ name: "Автостоянка", loot: [3, 0, 0], fatigue: false }, { name: "Затопленный тоннель", loot: [5, 1, 0], fatigue: true }],
    repair: { source: "output", index: 0, change: 1, explanation: "+1 к выработке воды за работника" },
  },
  {
    title: "Сбой генератора",
    briefing: "Воду починили. Теперь просел генератор. Мастерская может вернуть ему полную мощность на эту смену.",
    output: [4, 4, 2], upkeep: [4, 4, 3],
    routes: [{ name: "Дорожный пост", loot: [0, 1, 2], fatigue: false }, { name: "Заброшенная подстанция", loot: [0, 1, 4], fatigue: true }],
    repair: { source: "output", index: 2, change: 1, explanation: "+1 к выработке энергии за работника" },
  },
  {
    title: "Затишье перед бурей",
    briefing: "Сегодня последний выход наружу. Завтра вентиляция запросит пять единиц энергии. Проверь запасы до отбоя.",
    output: [4, 4, 3], upkeep: [4, 4, 3],
    routes: [{ name: "Торговый киоск", loot: [1, 2, 1], fatigue: false }, { name: "Депо на открытой местности", loot: [2, 2, 3], fatigue: true }],
  },
  {
    title: "Радиационная буря",
    briefing: "Под завалами гремит дверь. Вылазок сегодня нет. Мастерская может снизить расход энергии на вентиляцию.",
    output: [4, 4, 3], upkeep: [4, 4, 5], routes: [],
    repair: { source: "upkeep", index: 2, change: -1, explanation: "−1 к расходу энергии" },
  },
  {
    title: "Последняя смена",
    briefing: "Сегодня промываем фильтры. Мастерская поможет сэкономить воду. К утру фон должен упасть.",
    output: [4, 4, 3], upkeep: [6, 4, 3], routes: [],
    repair: { source: "upkeep", index: 0, change: -1, explanation: "−1 к расходу воды" },
  },
];
export function newVault() {
  return { day: 0, stock: [5, 4, 4], jobs: [null, null, null, null], extra: null, cola: true, route: 0, tired: null };
}
export function assignJob(state, resident, job, extra) {
  if (extra) {
    if (!state.cola || !job || job === "outside" || !state.jobs[resident])
      return false;
    state.extra = { resident, job };
  }
  else {
    if (job === "outside") {
      if (!days[state.day].routes.length || state.jobs.some((assigned, index) => assigned === "outside" && index !== resident))
        return false;
    }
    state.jobs[resident] = job;
    if (!job && state.extra?.resident === resident)
      state.extra = null;
  }
  return true;
}
export function forecastVault(state) {
  const day = days[state.day];
  const output = [...day.output];
  const upkeep = [...day.upkeep];
  const production = [0, 0, 0];
  const jobs = [...state.jobs.map((job, resident) => ({ resident, job })), ...(state.extra ? [state.extra] : [])];
  const repair = day.repair;
  if (repair && jobs.some(({ job }) => job === "workshop")) {
    (repair.source === "output" ? output : upkeep)[repair.index] += repair.change;
  }
  for (const { resident, job } of jobs) {
    const index = productionRooms.findIndex((room) => room === job);
    if (index < 0)
      continue;
    const base = output[index];
    production[index] += base + Number(residents[resident].specialty === job) - Number(state.tired === resident);
  }
  const explorer = state.jobs.indexOf("outside");
  const route = explorer < 0 ? undefined : day.routes[state.route];
  const loot = route ? [...route.loot] : [0, 0, 0];
  if (route && residents[explorer].specialty === "outside") {
    const largest = loot.indexOf(Math.max(...loot));
    loot[largest] += 1;
  }
  const [water, food, power] = state.stock.map((quantity, i) => quantity + production[i] + loot[i] - upkeep[i]);
  const balance = [water, food, power];
  return { production, upkeep, loot, balance, route, tired: route?.fatigue ? explorer : null };
}
export function nextVaultDay(state, settlement) {
  const day = state.day + 1;
  return {
    day, stock: settlement.balance, tired: settlement.tired, route: 0, extra: null,
    cola: state.cola && !state.extra,
    jobs: state.jobs.map((job) => job === "outside" && !days[day].routes.length ? null : job),
  };
}
