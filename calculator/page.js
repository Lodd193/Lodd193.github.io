// Connects the boxes on calculator.html to the sums in formulas.js.
// Nothing typed here is stored or sent: the only requests are for the project files.
import { FIELDS, FIELD_IDS as ids, NEEDED_FOR_TIME, NEEDED_FOR_MONEY, checkAll } from './fields.js';
import { workOutTime, workOutCosts, workOutSaving, workOutCash, paybackMonths, scenario } from './formulas.js';
import { whole, pounds, pence, decimal, payback, make } from './format.js';
import { loadProjects } from './projects.js';

/** @typedef {import('./fields.js').FieldId} FieldId */
/** @typedef {import('./formulas.js').Time} Time */
/** @typedef {import('./formulas.js').Costs} Costs */
/** @typedef {import('./projects.js').Project} Project */
/** @typedef {Partial<Record<FieldId, string>>} Errors */

/**
 * The figures typed so far. Some may be missing, so check `time` or `costs` is there before using one.
 * @typedef {import('./formulas.js').TimeFigures & import('./formulas.js').MoneyFigures
 *   & { salary?: number, rangePercent?: number }} Figures
 */

/**
 * Find an element that calculator.html must have.
 * @param {string} id
 * @returns {HTMLElement}
 */
const $ = (id) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`calculator.html has no #${id}`);
  return element;
};

/** One of the boxes or lists a visitor fills in. @type {(id: string) => HTMLInputElement | HTMLSelectElement} */
const input = (id) => /** @type {HTMLInputElement | HTMLSelectElement} */ ($(id));

/** @type {(id: FieldId) => string} */
const labelOf = (id) => document.querySelector(`label[for="${id}"]`)?.textContent ?? '';

// --- The boxes -----------------------------------------------------------------

/** @type {(id: FieldId, value: number | undefined) => void} */
const setField = (id, value) => {
  input(id).value = value === undefined ? '' : value.toLocaleString('en-GB', { maximumFractionDigits: 10 });
  $(id).dataset.checked = '';
};

const resetFields = () => {
  ids.forEach((id) => setField(id, FIELDS[id].start));
  input('period').value = 'day';
};

/** @type {(errors: Errors) => void} */
const showErrors = (errors) => {
  ids.forEach((id) => {
    // Wait until someone leaves a box before saying it is wrong.
    const message = $(id).dataset.checked ? (errors[id] ?? '') : '';
    $(`${id}-error`).textContent = message;
    if (message) $(id).setAttribute('aria-invalid', 'true');
    else $(id).removeAttribute('aria-invalid');
  });
};

// --- The result ----------------------------------------------------------------

/**
 * Before a result can be shown, say what is missing. Links appear for the last few.
 * @param {FieldId[]} missing
 * @param {Errors} errors
 */
const showStillNeeded = (missing, errors) => {
  const box = $('still-needed');
  box.replaceChildren();
  const wrong = missing.filter((id) => errors[id]);
  if (missing.length === 0) return;
  if (missing.length > 4 && wrong.length === 0) {
    box.append(make('p', 'Fill in the boxes to see the result.'));
    return;
  }
  const links = missing.map((id) => {
    const link = make('a', labelOf(id) + (errors[id] ? ' (needs correcting)' : ''));
    link.href = `#${id}`;
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const closed = /** @type {HTMLDetailsElement | null} */ ($(id).closest('details:not([open])'));
      if (closed) closed.open = true;
      $(id).focus();
    });
    return make('li', '', [link]);
  });
  box.append(make('p', 'Still needed:'), make('ul', '', links));
};

/**
 * Caution only reduces a saving, so it is only mentioned when there is one.
 * @type {(f: Figures, time: Time) => string}
 */
const cautionNote = (f, time) =>
  time.hoursSaved > 0 && f.cautionPercent > 0 ? ` ${decimal(f.cautionPercent)}% has been taken off for caution.` : '';

/** @type {(f: Figures, time: Time | null) => void} */
const showTime = (f, time) => {
  const extra = time && time.hoursSaved < 0;
  $('hours-label').textContent = extra ? 'Extra work a year' : 'Time saved a year';
  $('hours').textContent = time ? `${whole(Math.abs(time.hoursSaved))} hours` : '–';
  $('posts').textContent = time
    ? `The same as ${decimal(Math.abs(time.postsWorth))} full-time posts.${cautionNote(f, time)}`
    : '';

  const tooBusy = time && time.hoursEachPersonPerYear > time.hoursInOnePost;
  $('time-warning').hidden = !tooBusy;
  $('time-warning').textContent = tooBusy
    ? 'These figures add up to more than a full-time week for each person. Check the time, the number of employees and how often they do it.'
    : '';
};

/** @type {(f: Figures, cash: ReturnType<typeof workOutCash>) => string} */
const cashNote = (f, cash) => {
  if (cash.tooManyPosts) {
    return 'You entered more posts than the time saved would cover, so no cash saving is counted.';
  }
  if (f.postsRemoved === 0) {
    return `No posts are removed, so this is what the agent costs. Then ${pounds(cash.laterYears)} a year.`;
  }
  return `Pay for posts removed, less the agent’s costs. Then ${pounds(cash.laterYears)} a year.`;
};

/**
 * What an empty money box says: once the hours are known, name what is still needed.
 * @type {(f: Figures, time: Time | null) => string}
 */
const moneyPrompt = (f, time) => {
  if (!time) return '–';
  const missing = NEEDED_FOR_MONEY.filter((id) => f[id] === undefined);
  if (missing.some((id) => id !== 'salaryWithOnCosts')) return 'Fill in the missing boxes to see this';
  return 'Add the salary with on-costs to see this';
};

/**
 * The first box should hold a result, so time goes first until there is a money figure.
 * @param {boolean} timeFirst
 */
const orderResults = (timeFirst) => {
  const time = /** @type {HTMLElement} */ ($('hours').parentElement);
  if (timeFirst) $('results').prepend(time);
  else $('cash-first').parentElement?.after(time);
};

/** @type {(f: Figures, time: Time | null, costs: Costs | null) => void} */
const showMoney = (f, time, costs) => {
  const prompt = moneyPrompt(f, time);
  const saving = time && costs && workOutSaving(time, costs, f.salaryWithOnCosts);
  const without = time && costs && f.salary !== undefined && workOutSaving(time, costs, f.salary);
  const cash = time && costs && workOutCash(f, time, costs);

  $('saving-first').textContent = saving ? pounds(saving.firstYear) : prompt;
  $('saving-later').textContent = saving ? `Then ${pounds(saving.laterYears)} a year.` : '';
  $('saving-without').textContent = without
    ? `Without on-costs: ${pounds(without.firstYear)}, then ${pounds(without.laterYears)} a year.`
    : '';
  $('cash-first').textContent = cash ? pounds(cash.firstYear) : prompt;
  $('cash-note').textContent = cash ? cashNote(f, cash) : 'Only money that leaves the budget.';
  const needsMoney = time !== null && costs === null;
  for (const id of ['saving-first', 'cash-first']) $(id).classList.toggle('calc-figure--prompt', needsMoney);
  orderResults(needsMoney);
};

/** @type {(f: Figures, timeReady: boolean, moneyReady: boolean) => void} */
const showRange = (f, timeReady, moneyReady) => {
  for (const name of /** @type {const} */ (['low', 'expected', 'high'])) {
    // Only the low and high results need the range.
    const ready = name === 'expected' || f.rangePercent !== undefined;
    const hasTime = timeReady && ready;
    const hasMoney = moneyReady && ready;
    const figures = scenario(f, name);
    const time = hasTime ? workOutTime(figures) : null;
    const costs = hasMoney ? workOutCosts(figures) : null;
    const saving = time && costs && workOutSaving(time, costs, f.salaryWithOnCosts);
    $(`${name}-hours`).textContent = time ? whole(time.hoursSaved) : '–';
    $(`${name}-first`).textContent = saving ? pounds(saving.firstYear) : '–';
    $(`${name}-later`).textContent = saving ? pounds(saving.laterYears) : '–';
    $(`${name}-payback`).textContent = costs && saving ? payback(paybackMonths(costs.setUp, saving.laterYears)) : '–';
  }
  if (timeReady && f.rangePercent !== undefined) {
    $('range-note').textContent =
      `Low and high change the minutes saved, and the agent’s share, by ${decimal(f.rangePercent)}% either way. The agent’s costs stay the same.`;
  }
};

/** @type {(f: Figures, time: Time | null, costs: Costs | null) => void} */
const showWorking = (f, time, costs) => {
  const saving = time && costs && workOutSaving(time, costs, f.salaryWithOnCosts);
  /** @type {[name: string, how: string, answer: string | null][]} */
  const steps = [
    ['Times the task is done a year', 'employees × how often × weeks worked', time && whole(time.itemsPerYear)],
    ['Hours spent now', 'times a year × minutes now ÷ 60, plus redoing mistakes', time && whole(time.hoursNow)],
    [
      'Hours spent with the agent',
      'the agent’s share at the new time, the rest at the old time, plus redoing mistakes',
      time && whole(time.hoursAfter),
    ],
    ['Hours saved before caution', 'hours now − hours with the agent', time && whole(time.hoursBeforeCaution)],
    ['Hours saved', 'after the reduction for optimism', time && whole(time.hoursSaved)],
    ['Hours in one full-time post', 'full-time hours × weeks worked', time && whole(time.hoursInOnePost)],
    ['Cost of one hour', 'salary with on-costs ÷ hours in one full-time post', saving && pence(saving.hourlyCost)],
    ['Value of the time saved', 'hours saved × cost of one hour', saving && pounds(saving.timeValue)],
    ['Agent’s running cost', 'after the addition for optimism', costs && pounds(costs.running)],
    ['Agent’s set-up cost', 'after the addition for optimism', costs && pounds(costs.setUp)],
    ['Potential saving, first year', 'value of time − running cost − set-up cost', saving && pounds(saving.firstYear)],
    ['Potential saving, later years', 'value of time − running cost', saving && pounds(saving.laterYears)],
  ];
  $('working').replaceChildren(
    ...steps.map(([name, how, answer]) => {
      const heading = make('th', name, [make('small', how)]);
      heading.scope = 'row';
      return make('tr', '', [heading, make('td', answer ?? '–')]);
    }),
  );
};

/** @type {ReturnType<typeof setTimeout> | undefined} */
let announceTimer;
/** @type {(text: string) => void} */
const announce = (text) => {
  // Wait for a pause in typing, so a screen reader hears one answer.
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    $('announce').textContent = text;
  }, 900);
};

const update = () => {
  const texts = Object.fromEntries(ids.map((id) => [id, input(id).value]));
  const { values, errors } = checkAll(texts);
  const figures = /** @type {Figures} */ ({ ...values, period: input('period').value });
  /** @type {(id: FieldId) => boolean} */
  const isMissing = (id) => values[id] === undefined;

  const hasTime = !NEEDED_FOR_TIME.some(isMissing);
  const hasMoney = hasTime && !NEEDED_FOR_MONEY.some(isMissing);
  const time = hasTime ? workOutTime(figures) : null;
  const costs = hasMoney ? workOutCosts(figures) : null;

  showErrors(errors);
  showStillNeeded(ids.filter(isMissing), errors);
  showTime(figures, time);
  showMoney(figures, time, costs);
  showRange(figures, hasTime, hasMoney);
  showWorking(figures, time, costs);
  $('detail').hidden = !hasTime;

  // The bar on phones, and the spoken summary, repeat what the result shows.
  $('bar').hidden = !hasTime;
  $('bar-label').textContent = hasMoney ? 'Potential saving, first year' : $('hours-label').textContent;
  $('bar-figure').textContent = hasMoney ? $('saving-first').textContent : $('hours').textContent;
  announce(hasTime ? `${$('bar-label').textContent}: ${$('bar-figure').textContent}` : '');
};

// --- Projects ------------------------------------------------------------------

/** @type {Record<string, Project>} */
let projects = {};

/**
 * Put a project's newest figures in the boxes. Salaries are left for the visitor.
 * @param {Project} project
 * @returns {string} what to tell the visitor about the figures
 */
const useProjectFigures = (project) => {
  const { baseline, forecast } = project.versions[project.versions.length - 1];
  const figures = {
    minutesNow: baseline.minutes_now,
    people: baseline.people,
    timesEach: baseline.times_each,
    weeksWorked: baseline.weeks_worked,
    minutesWithAgent: forecast.minutes_with_agent,
    sharePercent: forecast.share_percent,
    cautionPercent: forecast.caution_percent,
    runningCost: forecast.running_cost_per_year,
    setUpCost: forecast.set_up_cost,
  };
  for (const [id, figure] of Object.entries(figures)) setField(/** @type {FieldId} */ (id), figure.value);
  input('period').value = baseline.period;

  // Say plainly what kind of figures these are.
  const types = Object.values(figures).map((figure) => figure.type);
  if (types.includes('example')) return 'These figures are made up, to show how it works. Add your own salaries.';
  if (types.includes('estimate')) return 'Some of these figures are estimates. Add your own salaries.';
  return 'These figures were measured. Add your own salaries.';
};

const chooseProject = () => {
  const project = projects[input('project').value];
  $('project-note').textContent = project ? useProjectFigures(project) : '';
  update();
};

const listProjects = async () => {
  try {
    projects = await loadProjects();
    for (const [file, { project }] of Object.entries(projects)) {
      const option = make('option', project);
      option.value = file;
      $('project').append(option);
    }
  } catch (error) {
    console.error(error);
    $('project-note').textContent = 'The examples did not load. You can still enter your own figures.';
  }
};

// --- Start ---------------------------------------------------------------------

ids.forEach((id) => {
  $(id).addEventListener('input', update);
  $(id).addEventListener('change', () => {
    $(id).dataset.checked = 'yes';
    update();
  });
});
$('period').addEventListener('change', update);
$('project').addEventListener('change', chooseProject);
$('reset').addEventListener('click', () => {
  resetFields();
  input('project').value = '';
  $('project-note').textContent = '';
  update();
});
$('calculator').addEventListener('submit', (event) => event.preventDefault());

resetFields();
update();
listProjects();
