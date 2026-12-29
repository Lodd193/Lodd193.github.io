// Connects the boxes on calculator.html to the sums in formulas.js.
// Nothing typed here is stored or sent: the only requests are for the project files.
import { FIELDS, NEEDED_FOR_TIME, NEEDED_FOR_MONEY, checkAll } from './fields.js';
import { workOutTime, workOutCosts, workOutSaving, workOutCash, paybackMonths, scenario } from './formulas.js';
import { whole, pounds, pence, decimal, payback, make } from './format.js';
import { loadProjects } from './projects.js';

const $ = (id) => document.getElementById(id);
const ids = Object.keys(FIELDS);
const labelOf = (id) => document.querySelector(`label[for="${id}"]`).textContent;

// --- The boxes -----------------------------------------------------------------

const setField = (id, value) => {
  $(id).value = value === undefined ? '' : value.toLocaleString('en-GB', { maximumFractionDigits: 10 });
  $(id).dataset.checked = '';
};

const resetFields = () => {
  ids.forEach((id) => setField(id, FIELDS[id].start));
  $('period').value = 'day';
};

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

/** Before a result can be shown, say what is missing. Links appear for the last few. */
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
      const closed = $(id).closest('details:not([open])');
      if (closed) closed.open = true;
      $(id).focus();
    });
    return make('li', '', [link]);
  });
  box.append(make('p', 'Still needed:'), make('ul', '', links));
};

// Caution only reduces a saving, so it is only mentioned when there is one.
const cautionNote = (f, time) =>
  time.hoursSaved > 0 && f.cautionPercent > 0 ? ` ${decimal(f.cautionPercent)}% has been taken off for caution.` : '';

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

const cashNote = (f, cash) => {
  if (cash.tooManyPosts) {
    return 'You entered more posts than the time saved would cover, so no cash saving is counted.';
  }
  if (f.postsRemoved === 0) {
    return `No posts are removed, so this is what the agent costs. Then ${pounds(cash.laterYears)} a year.`;
  }
  return `Pay for posts removed, less the agent’s costs. Then ${pounds(cash.laterYears)} a year.`;
};

/** What an empty money box says: once the hours are known, name what is still needed. */
const moneyPrompt = (f, time) => {
  if (!time) return '–';
  const missing = NEEDED_FOR_MONEY.filter((id) => f[id] === undefined);
  if (missing.some((id) => id !== 'salaryWithOnCosts')) return 'Fill in the missing boxes to see this';
  return 'Add the salary with on-costs to see this';
};

/** The first box should hold a result, so time goes first until there is a money figure. */
const orderResults = (timeFirst) => {
  const time = $('hours').parentElement;
  if (timeFirst) $('results').prepend(time);
  else $('cash-first').parentElement.after(time);
};

const showMoney = (f, time, costs) => {
  const has = Boolean(costs);
  const prompt = moneyPrompt(f, time);
  const saving = has && workOutSaving(time, costs, f.salaryWithOnCosts);
  const without = has && f.salary !== undefined && workOutSaving(time, costs, f.salary);
  const cash = has && workOutCash(f, time, costs);

  $('saving-first').textContent = has ? pounds(saving.firstYear) : prompt;
  $('saving-later').textContent = has ? `Then ${pounds(saving.laterYears)} a year.` : '';
  $('saving-without').textContent = without
    ? `Without on-costs: ${pounds(without.firstYear)}, then ${pounds(without.laterYears)} a year.`
    : '';
  $('cash-first').textContent = has ? pounds(cash.firstYear) : prompt;
  $('cash-note').textContent = has ? cashNote(f, cash) : 'Only money that leaves the budget.';
  for (const id of ['saving-first', 'cash-first']) $(id).classList.toggle('calc-figure--prompt', !has && Boolean(time));
  orderResults(Boolean(time) && !has);
};

const showRange = (f, timeReady, moneyReady) => {
  for (const name of ['low', 'expected', 'high']) {
    // Only the low and high results need the range.
    const ready = name === 'expected' || f.rangePercent !== undefined;
    const hasTime = timeReady && ready;
    const hasMoney = moneyReady && ready;
    const figures = scenario(f, name);
    const time = hasTime && workOutTime(figures);
    const costs = hasMoney && workOutCosts(figures);
    const saving = hasMoney && workOutSaving(time, costs, f.salaryWithOnCosts);
    $(`${name}-hours`).textContent = hasTime ? whole(time.hoursSaved) : '–';
    $(`${name}-first`).textContent = hasMoney ? pounds(saving.firstYear) : '–';
    $(`${name}-later`).textContent = hasMoney ? pounds(saving.laterYears) : '–';
    $(`${name}-payback`).textContent = hasMoney ? payback(paybackMonths(costs.setUp, saving.laterYears)) : '–';
  }
  if (timeReady && f.rangePercent !== undefined) {
    $('range-note').textContent =
      `Low and high change the minutes saved, and the agent’s share, by ${decimal(f.rangePercent)}% either way. The agent’s costs stay the same.`;
  }
};

const showWorking = (f, time, costs) => {
  const saving = costs && workOutSaving(time, costs, f.salaryWithOnCosts);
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
      return make('tr', '', [heading, make('td', answer || '–')]);
    }),
  );
};

let announceTimer;
const announce = (text) => {
  // Wait for a pause in typing, so a screen reader hears one answer.
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    $('announce').textContent = text;
  }, 900);
};

const update = () => {
  const texts = Object.fromEntries(ids.map((id) => [id, $(id).value]));
  const { values, errors } = checkAll(texts);
  const figures = { ...values, period: $('period').value };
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

let projects = {};

/** Put a project's figures in the boxes. Salaries are left for the visitor. */
const useProjectFigures = (project) => {
  const { baseline, forecast } = project.versions.at(-1);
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
  for (const [id, figure] of Object.entries(figures)) setField(id, figure.value);
  $('period').value = baseline.period;

  // Say plainly what kind of figures these are.
  const types = Object.values(figures).map((figure) => figure.type);
  if (types.includes('example')) return 'These figures are made up, to show how it works. Add your own salaries.';
  if (types.includes('estimate')) return 'Some of these figures are estimates. Add your own salaries.';
  return 'These figures were measured. Add your own salaries.';
};

const chooseProject = () => {
  const project = projects[$('project').value];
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
  $('project').value = '';
  $('project-note').textContent = '';
  update();
});
$('calculator').addEventListener('submit', (event) => event.preventDefault());

resetFields();
update();
listProjects();
