// Run with: npm test (from the root of the repo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  timesPerYear,
  workOutTime,
  workOutCosts,
  workOutSaving,
  workOutCash,
  paybackMonths,
  scenario,
  compareWithForecast,
} from './formulas.js';
import { findProblems, isDate, loadProjects } from './projects.js';
import { FIELDS, FIELD_IDS, NEEDED_FOR_MONEY, NEEDED_FOR_TIME, checkAll, checkField, readNumber } from './fields.js';

// The worked example in README.md. Every figure is made up.
/** @type {import('./formulas.js').TimeFigures & import('./formulas.js').MoneyFigures & { salary: number, rangePercent: number }} */
const example = {
  minutesNow: 15,
  people: 6,
  timesEach: 8,
  period: 'day',
  salary: 30000,
  salaryWithOnCosts: 37500,
  fullTimeHours: 37.5,
  weeksWorked: 42,
  minutesWithAgent: 9,
  sharePercent: 80,
  runningCost: 1200,
  setUpCost: 8000,
  redoPercentNow: 0,
  redoPercentAfter: 0,
  redoMinutes: 0,
  cautionPercent: 20,
  costUpliftPercent: 20,
  rangePercent: 25,
  postsRemoved: 0,
};
/** @type {(changes: Partial<typeof example>) => typeof example} */
const change = (changes) => ({ ...example, ...changes });
/** @type {(actual: number | null, expected: number) => void} */
const near = (actual, expected) =>
  assert.ok(actual !== null && Math.abs(actual - expected) < 0.01, `${actual} is not ${expected}`);

test('worked example: time', () => {
  const time = workOutTime(example);
  near(time.itemsPerYear, 10080);
  near(time.hoursNow, 2520);
  near(time.hoursBeforeCaution, 806.4);
  near(time.hoursSaved, 645.12);
  near(time.hoursInOnePost, 1575);
  near(time.postsWorth, 0.4096);
  near(time.hoursEachPersonPerYear, 420);
});

test('worked example: money', () => {
  const time = workOutTime(example);
  const costs = workOutCosts(example);
  near(costs.running, 1440);
  near(costs.setUp, 9600);

  const withOnCosts = workOutSaving(time, costs, example.salaryWithOnCosts);
  near(withOnCosts.hourlyCost, 23.81);
  near(withOnCosts.timeValue, 15360);
  near(withOnCosts.firstYear, 4320);
  near(withOnCosts.laterYears, 13920);

  const withoutOnCosts = workOutSaving(time, costs, example.salary);
  near(withoutOnCosts.timeValue, 12288);
  near(withoutOnCosts.firstYear, 1248);

  const cash = workOutCash(example, time, costs);
  assert.equal(cash.saved, 0);
  near(cash.firstYear, -11040);
  near(cash.laterYears, -1440);
  near(paybackMonths(costs.setUp, withOnCosts.laterYears), 8.28);
});

test('worked example: low and high results', () => {
  /** @type {(name: 'low' | 'expected' | 'high') => number} */
  const firstYear = (name) => {
    const f = scenario(example, name);
    return workOutSaving(workOutTime(f), workOutCosts(f), f.salaryWithOnCosts).firstYear;
  };
  near(firstYear('low'), -2400);
  near(firstYear('expected'), 4320);
  near(firstYear('high'), 12960);
});

test('how often: day, week, month and year', () => {
  assert.equal(timesPerYear('day', 42), 210);
  assert.equal(timesPerYear('week', 42), 42);
  assert.equal(timesPerYear('month', 42), 12);
  assert.equal(timesPerYear('year', 42), 1);
});

test('fewer mistakes add to the saving, and more mistakes reduce it', () => {
  // 10,080 items x 5% x 30 minutes = 252 hours, less 20% for caution.
  const fewer = workOutTime(change({ redoPercentNow: 10, redoPercentAfter: 5, redoMinutes: 30 }));
  near(fewer.hoursSaved, 645.12 + 201.6);
  const more = workOutTime(change({ redoPercentNow: 5, redoPercentAfter: 10, redoMinutes: 30 }));
  near(more.hoursSaved, 645.12 - 201.6);
});

test('a slower agent shows as extra work, and caution does not shrink it', () => {
  const slower = change({ minutesWithAgent: 20 });
  const time = workOutTime(slower);
  near(time.hoursSaved, -672);
  assert.ok(workOutTime(scenario(slower, 'low')).hoursSaved < time.hoursSaved);
  assert.ok(workOutTime(scenario(slower, 'high')).hoursSaved > time.hoursSaved);
});

test('the high result stays within what is possible', () => {
  const f = scenario(change({ minutesWithAgent: 1, sharePercent: 95, rangePercent: 100 }), 'high');
  assert.equal(f.minutesWithAgent, 0);
  assert.equal(f.sharePercent, 100);
});

test('cash: removing posts', () => {
  const big = change({ people: 60, postsRemoved: 2 });
  const cash = workOutCash(big, workOutTime(big), workOutCosts(big));
  assert.equal(cash.saved, 75000);

  // Exactly as many posts as the time freed is allowed.
  const time = { ...workOutTime(big), postsWorth: 2 };
  assert.equal(workOutCash(big, time, workOutCosts(big)).tooManyPosts, false);

  // More posts than the time freed: warn, and claim nothing.
  const tooMany = change({ postsRemoved: 1 });
  const refused = workOutCash(tooMany, workOutTime(tooMany), workOutCosts(tooMany));
  assert.equal(refused.tooManyPosts, true);
  assert.equal(refused.saved, 0);

  // Extra work with no posts removed must not set off the warning.
  const slower = change({ minutesWithAgent: 20 });
  assert.equal(workOutCash(slower, workOutTime(slower), workOutCosts(slower)).tooManyPosts, false);
});

test('the expected result does not need a range', () => {
  const f = change({});
  Object.assign(f, { rangePercent: undefined });
  assert.equal(scenario(f, 'expected'), f);
});

test('payback: none needed, and never', () => {
  assert.equal(paybackMonths(0, 500), 0);
  assert.equal(paybackMonths(0, 0), 0);
  assert.equal(paybackMonths(8000, 0), null);
  assert.equal(paybackMonths(8000, -10), null);
});

test('measured results are compared with the same share of the year', () => {
  // The figures from the first spec, over a full year.
  const year = compareWithForecast(15.12, 606, {
    start: '2027-01-01',
    end: '2027-12-31',
    items: 12600,
    minutes_per_item: 11.8,
  });
  near(year.hoursSaved, 697.2);
  near(year.percentOfForecast, 115.05);

  const quarter = compareWithForecast(15.12, 730, {
    start: '2027-01-01',
    end: '2027-03-14',
    items: 2000,
    minutes_per_item: 11.12,
  });
  assert.equal(quarter.days, 73);
  near(quarter.forecastHours, 146);

  // Nothing was forecast, so there is no share of it to show.
  const nothing = compareWithForecast(15, 0, {
    start: '2027-01-01',
    end: '2027-12-31',
    items: 10,
    minutes_per_item: 9,
  });
  assert.equal(nothing.percentOfForecast, null);
  near(nothing.hoursSaved, 1);
});

test('reading what people type', () => {
  assert.equal(readNumber('£30,000'), 30000);
  assert.equal(readNumber(' 37.5 '), 37.5);
  assert.equal(readNumber('80%'), 80);
  assert.equal(readNumber('1,250,000.25'), 1250000.25);
  assert.equal(readNumber('.5'), 0.5);
  for (const bad of ['30k', '1,5', 'ten', '-', '.', '1.2.3']) assert.ok(Number.isNaN(readNumber(bad)), bad);
});

test('impossible figures get a clear message', () => {
  assert.equal(checkField('sharePercent', '120').error, 'The share the agent can handle cannot be above 100.');
  assert.equal(checkField('people', '0').error, 'The number of employees must be more than 0.');
  assert.equal(checkField('runningCost', '-5').error, 'The running cost cannot be below 0.');
  assert.equal(checkField('setUpCost', '0').value, 0);
  assert.equal(checkField('salary', '').empty, true);
  assert.equal(checkField('salary', '  ').empty, true);
  assert.equal(checkField('people', 'six').error, 'Enter the number of employees as a number, such as 1,250 or 7.5.');
  assert.ok(checkAll({ salary: '30000', salaryWithOnCosts: '20000' }).errors.salaryWithOnCosts);
});

test('every box accepts its limits, and refuses anything past them', () => {
  for (const id of FIELD_IDS) {
    const { name, min, above, max } = FIELDS[id];
    assert.ok(name, id);
    assert.equal(checkField(id, String(max)).value, max, id);
    assert.ok(checkField(id, String(max + 1)).error, id);
    assert.equal(checkField(id, String(min)).error === undefined, !above, id);
    assert.ok(checkField(id, String(min - 1)).error, id);
  }
  const mustBeMoreThanZero = FIELD_IDS.filter((id) => FIELDS[id].above);
  assert.deepEqual(mustBeMoreThanZero, [
    'minutesNow',
    'people',
    'timesEach',
    'salary',
    'salaryWithOnCosts',
    'fullTimeHours',
    'weeksWorked',
  ]);
});

test('all the boxes are checked together', () => {
  const { values, errors, empty } = checkAll({ people: '6', timesEach: 'lots', salary: '30000' });
  assert.deepEqual(values, { people: 6, salary: 30000 });
  assert.deepEqual(Object.keys(errors), ['timesEach']);
  assert.equal(empty.length, FIELD_IDS.length - 3);
  assert.ok(!empty.includes('people'));

  const lower = checkAll({ salary: '30000', salaryWithOnCosts: '29999' });
  assert.equal(lower.values.salaryWithOnCosts, undefined);
  assert.ok(lower.errors.salaryWithOnCosts);
  const same = checkAll({ salary: '30000', salaryWithOnCosts: '30000' });
  assert.equal(same.values.salaryWithOnCosts, 30000);
  assert.deepEqual(checkAll({ salaryWithOnCosts: '20000' }).errors, {});
});

test('only two boxes can be left empty without holding up a result', () => {
  const needed = [...NEEDED_FOR_TIME, ...NEEDED_FOR_MONEY];
  const optional = FIELD_IDS.filter((id) => !needed.includes(id));
  assert.deepEqual(optional, ['salary', 'rangePercent']);
  assert.deepEqual(NEEDED_FOR_MONEY, [
    'salaryWithOnCosts',
    'runningCost',
    'setUpCost',
    'costUpliftPercent',
    'postsRemoved',
  ]);
});

test('staff costs are never filled in for the visitor', () => {
  assert.equal(FIELDS.salary.start, undefined);
  assert.equal(FIELDS.salaryWithOnCosts.start, undefined);
});

test('every box on the page has a label, and the page has every box', () => {
  const page = readFileSync(new URL('../calculator.html', import.meta.url), 'utf8');
  for (const id of Object.keys(FIELDS)) {
    assert.ok(page.includes(`<label for="${id}">`), `${id} has no label`);
    assert.ok(page.includes(`<input id="${id}"`), `${id} has no box`);
    assert.ok(page.includes(`id="${id}-error"`), `${id} has nowhere to show an error`);
  }
});

const folder = new URL('./projects/', import.meta.url);
const listed = JSON.parse(readFileSync(new URL('index.json', folder), 'utf8'));
/** @type {(name: string) => any} */
const readProject = (name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8'));

test('project files are complete, and hold no staff costs', () => {
  const files = readdirSync(folder).filter((name) => name !== 'index.json');
  assert.deepEqual([...listed].sort(), files.sort(), 'index.json must list every project file');
  for (const name of listed) {
    assert.doesNotMatch(readFileSync(new URL(name, folder), 'utf8'), /salary|£/i, `${name} must not hold staff costs`);
    assert.deepEqual(findProblems(readProject(name)), [], name);
  }
});

/** A complete project file with one result, after `damage` has been done to it. @type {(damage: (project: any) => void) => string[]} */
const problemsAfter = (damage) => {
  const project = readProject('shared-inbox-agent.json');
  project.results = [
    { start: '2027-03-01', end: '2027-03-01', items: 5, minutes_per_item: 9, test_data: true, note: 'One day' },
  ];
  damage(project);
  return findProblems(project);
};

test('a complete project file has no problems', () => {
  assert.deepEqual(
    problemsAfter(() => {}),
    [],
    'a one-day result is allowed',
  );
  const frozen = problemsAfter((p) => Object.assign(p.versions[0], { status: 'frozen', frozen_on: '2028-02-29' }));
  assert.deepEqual(frozen, []);
  const zeros = problemsAfter((p) => {
    p.versions[0].forecast.running_cost_per_year.value = 0;
    p.results[0].minutes_per_item = 0;
    p.results[0].test_data = false;
  });
  assert.deepEqual(zeros, []);
  for (const period of ['day', 'week', 'month', 'year']) {
    assert.deepEqual(
      problemsAfter((p) => (p.versions[0].baseline.period = period)),
      [],
    );
  }
  for (const type of ['example', 'estimate', 'measured']) {
    assert.deepEqual(
      problemsAfter((p) => (p.versions[0].baseline.people.type = type)),
      [],
    );
  }
});

test('only real dates in the right form count as dates', () => {
  assert.equal(isDate('2027-02-28'), true);
  for (const bad of ['2027-02-30', '2027-13-01', '2027-02-01T09:00', ' 2027-02-01', '2027', '']) {
    assert.equal(isDate(bad), false, bad);
  }
});

test('a project file with a problem is left off the page, and the rest still load', async (t) => {
  const good = readProject('shared-inbox-agent.json');
  /** @type {Record<string, unknown>} */
  const files = { 'index.json': ['good.json', 'bad.json'], 'good.json': good, 'bad.json': { ...good, task: '' } };
  t.mock.method(globalThis, 'fetch', async (/** @type {URL} */ url) => {
    assert.match(url.href, /\/calculator\/projects\/[a-z]+\.json$/);
    return Response.json(files[url.href.split('/').pop() ?? '']);
  });
  const log = t.mock.method(console, 'error', () => {});
  assert.deepEqual(await loadProjects(), { 'good.json': good });
  assert.deepEqual(log.mock.calls[0].arguments, ['bad.json was left out:', ['task is missing']]);
});

test('a project file that does not load is an error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 404 }));
  await assert.rejects(loadProjects(), /projects\/index\.json: 404/);
});

test('each mistake in a project file is found, and nothing else is reported', () => {
  /** @type {[(project: any) => void, string][]} */
  const mistakes = [
    [(p) => (p.format_version = 1), 'format_version must be 2'],
    [(p) => delete p.project, 'project is missing'],
    [(p) => (p.task = '  '), 'task is missing'],
    [(p) => delete p.starts, 'starts is missing'],
    [(p) => (p.ends = 5), 'ends is missing'],
    [(p) => delete p.not_in_pounds, 'not_in_pounds must be a list'],
    [(p) => (p.versions = []), 'versions needs at least one entry'],
    [(p) => delete p.results, 'results must be a list, even if it is empty'],

    [(p) => (p.versions[0].version = 2), 'version 1: version must be 1'],
    [(p) => (p.versions[0].status = 'done'), 'version 1: status must be draft or frozen'],
    [(p) => (p.versions[0].status = 'frozen'), 'version 1: frozen_on must be a real date'],
    [
      (p) => Object.assign(p.versions[0], { status: 'frozen', frozen_on: '2027-02-30' }),
      'version 1: frozen_on must be a real date',
    ],
    [(p) => delete p.versions[0].reason, 'version 1: reason is missing'],
    [(p) => (p.versions[0].baseline.period = 'fortnight'), 'version 1: period must be day, week, month or year'],
    [(p) => (p.versions[0].baseline.people.value = -1), 'version 1: people needs a value of 0 or more'],
    [(p) => (p.versions[0].baseline.people.value = '6'), 'version 1: people needs a value of 0 or more'],
    [(p) => (p.versions[0].baseline.people.type = 'guess'), 'version 1: people needs a type'],
    [(p) => delete p.versions[0].forecast.set_up_cost.source, 'version 1: set_up_cost needs a source'],

    [(p) => (p.results[0].start = '2027-02-30'), 'result 1: start and end must be real dates'],
    [(p) => (p.results[0].end = '2027-02-30'), 'result 1: start and end must be real dates'],
    [(p) => (p.results[0].end = '1 March 2027'), 'result 1: start and end must be real dates'],
    [(p) => (p.results[0].end = '2027-02-01'), 'result 1: end is before start'],
    [(p) => (p.results[0].items = 0), 'result 1: items must be more than 0'],
    [(p) => (p.results[0].minutes_per_item = -1), 'result 1: minutes_per_item is missing'],
    [(p) => delete p.results[0].test_data, 'result 1: test_data must be true or false'],
    [(p) => (p.results[0].note = ''), 'result 1: note must explain the difference from the forecast'],
  ];
  for (const [damage, problem] of mistakes) assert.deepEqual(problemsAfter(damage), [problem]);
});

test('every figure in a project file is needed', () => {
  const { baseline, forecast } = readProject('shared-inbox-agent.json').versions[0];
  const names = [...Object.keys(baseline).filter((name) => name !== 'period'), ...Object.keys(forecast)];
  assert.equal(names.length, 9);
  for (const name of names) {
    const part = name in baseline ? 'baseline' : 'forecast';
    assert.deepEqual(
      problemsAfter((p) => delete p.versions[0][part][name]),
      ['a value of 0 or more', 'a type', 'a source'].map((thing) => `version 1: ${name} needs ${thing}`),
    );
  }
  assert.equal(problemsAfter((p) => delete p.versions[0].baseline).length, 1 + 4 * 3);
  assert.equal(problemsAfter((p) => delete p.versions[0].forecast).length, 5 * 3);
});
