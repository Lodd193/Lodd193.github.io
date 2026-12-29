// Every sum the benefits calculator does. Nothing in this file touches the web
// page, so each function can be tested on its own (see formulas.test.js).
//
// Words used here:
//   item    one piece of work, such as one email
//   on-costs what an employer pays on top of salary, such as pension
//   WTE     whole time equivalent: one WTE is one full-time post

/**
 * @typedef {'day' | 'week' | 'month' | 'year'} Period
 *
 * What the hours are worked out from.
 * @typedef {{
 *   minutesNow: number, people: number, timesEach: number, period: Period, weeksWorked: number, fullTimeHours: number,
 *   minutesWithAgent: number, sharePercent: number, cautionPercent: number,
 *   redoPercentNow: number, redoPercentAfter: number, redoMinutes: number,
 * }} TimeFigures
 *
 * What the money needs as well.
 * @typedef {{
 *   salaryWithOnCosts: number, runningCost: number, setUpCost: number, costUpliftPercent: number, postsRemoved: number,
 * }} MoneyFigures
 *
 * @typedef {ReturnType<typeof workOutTime>} Time
 * @typedef {{ running: number, setUp: number }} Costs
 */

/**
 * How many times a year each choice of "how often" comes round.
 * @param {Period} period
 * @param {number} weeksWorked
 * @returns {number}
 */
export function timesPerYear(period, weeksWorked) {
  if (period === 'day') return weeksWorked * 5; // the page says five days a week
  if (period === 'week') return weeksWorked;
  if (period === 'month') return 12; // monthly work is planned around leave
  return 1; // 'year'
}

/**
 * Time spent on the task now and with the agent, in hours a year.
 * @param {TimeFigures} f
 */
export function workOutTime(f) {
  const itemsPerYear = f.people * f.timesEach * timesPerYear(f.period, f.weeksWorked);
  const agentShare = f.sharePercent / 100;

  const taskHoursNow = (itemsPerYear * f.minutesNow) / 60;
  const redoHoursNow = (itemsPerYear * (f.redoPercentNow / 100) * f.redoMinutes) / 60;
  const hoursNow = taskHoursNow + redoHoursNow;

  // Items the agent cannot handle still take the old amount of time.
  const minutesPerItemAfter = agentShare * f.minutesWithAgent + (1 - agentShare) * f.minutesNow;
  const redoHoursAfter = (itemsPerYear * (f.redoPercentAfter / 100) * f.redoMinutes) / 60;
  const hoursAfter = (itemsPerYear * minutesPerItemAfter) / 60 + redoHoursAfter;

  const hoursBeforeCaution = hoursNow - hoursAfter;
  // Only a saving is reduced for caution. Reducing extra work would make a bad
  // result look better.
  const hoursSaved = hoursBeforeCaution > 0 ? hoursBeforeCaution * (1 - f.cautionPercent / 100) : hoursBeforeCaution;

  const hoursInOnePost = f.fullTimeHours * f.weeksWorked;
  return {
    itemsPerYear,
    hoursNow,
    hoursAfter,
    hoursBeforeCaution,
    hoursSaved,
    hoursInOnePost,
    postsWorth: hoursSaved / hoursInOnePost,
    hoursEachPersonPerYear: hoursNow / f.people,
  };
}

/**
 * What the agent costs, after adding the allowance for costs running over.
 * @param {Pick<MoneyFigures, 'runningCost' | 'setUpCost' | 'costUpliftPercent'>} f
 * @returns {Costs}
 */
export function workOutCosts(f) {
  const uplift = 1 + f.costUpliftPercent / 100;
  return { running: f.runningCost * uplift, setUp: f.setUpCost * uplift };
}

/**
 * Value of the time saved, less the agent's costs, at one salary figure.
 * @param {Time} time
 * @param {Costs} costs
 * @param {number} salary
 */
export function workOutSaving(time, costs, salary) {
  const hourlyCost = salary / time.hoursInOnePost;
  const timeValue = time.hoursSaved * hourlyCost;
  return {
    hourlyCost,
    timeValue,
    firstYear: timeValue - costs.running - costs.setUp,
    laterYears: timeValue - costs.running,
  };
}

/**
 * Money that really leaves the budget. It is only saved if posts are removed.
 * @param {Pick<MoneyFigures, 'postsRemoved' | 'salaryWithOnCosts'>} f
 * @param {Time} time
 * @param {Costs} costs
 */
export function workOutCash(f, time, costs) {
  const tooManyPosts = f.postsRemoved > 0 && f.postsRemoved > time.postsWorth;
  const saved = tooManyPosts ? 0 : f.postsRemoved * f.salaryWithOnCosts;
  return {
    tooManyPosts,
    saved,
    firstYear: saved - costs.running - costs.setUp,
    laterYears: saved - costs.running,
  };
}

/**
 * Months until the value of the time saved covers the set-up cost. `null` means never.
 * @param {number} setUpCost
 * @param {number} yearlySaving
 * @returns {number | null}
 */
export function paybackMonths(setUpCost, yearlySaving) {
  if (setUpCost === 0) return 0;
  if (yearlySaving <= 0) return null;
  return (setUpCost / yearlySaving) * 12;
}

/**
 * A worse or better version of the same figures. It changes the minutes saved
 * on each item, and the share the agent can handle, by the chosen percentage.
 * @template {Pick<TimeFigures, 'minutesNow' | 'minutesWithAgent' | 'sharePercent'> & { rangePercent?: number }} F
 * @param {F} f
 * @param {'low' | 'expected' | 'high'} name
 * @returns {F}
 */
export function scenario(f, name) {
  const range = (f.rangePercent ?? 0) / 100; // the expected result can be shown before a range is entered
  const minutesSaved = f.minutesNow - f.minutesWithAgent;
  const change = Math.abs(minutesSaved) * range;
  // If the agent is slower, a different share would blur which case is worse.
  const shareRange = minutesSaved > 0 ? range : 0;

  if (name === 'low') {
    return {
      ...f,
      minutesWithAgent: f.minutesWithAgent + change,
      sharePercent: f.sharePercent * (1 - shareRange),
    };
  }
  if (name === 'high') {
    return {
      ...f,
      minutesWithAgent: Math.max(0, f.minutesWithAgent - change),
      sharePercent: Math.min(100, f.sharePercent * (1 + shareRange)),
    };
  }
  return f;
}

/**
 * Compare what was measured with what was forecast.
 * The saving on each item is measured, then multiplied by the items handled. A
 * busier period therefore saves more hours in total. The forecast is cut to the
 * length of the review, so three months is compared with three months.
 * Both times must include putting mistakes right, or the answer will be wrong.
 * @param {number} baselineMinutes
 * @param {number} forecastHoursPerYear
 * @param {{ start: string, end: string, items: number, minutes_per_item: number }} result
 */
export function compareWithForecast(baselineMinutes, forecastHoursPerYear, result) {
  const oneDay = 24 * 60 * 60 * 1000;
  const days = (Date.parse(result.end) - Date.parse(result.start)) / oneDay + 1;
  const hoursSaved = (result.items * (baselineMinutes - result.minutes_per_item)) / 60;
  const forecastHours = forecastHoursPerYear * (days / 365);
  return {
    days,
    hoursSaved,
    forecastHours,
    percentOfForecast: forecastHours > 0 ? (hoursSaved / forecastHours) * 100 : null,
  };
}
