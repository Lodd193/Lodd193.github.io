// Run with: cd calculator && npm test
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
import { findProblems } from './projects.js';
import { FIELDS, checkAll, checkField, readNumber } from './fields.js';

// The worked example in README.md. Every figure is made up.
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
const change = (changes) => ({ ...example, ...changes });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} is not ${expected}`);

test('worked example: time', () => {
  const time = workOutTime(example);
  near(time.itemsPerYear, 10080);
  near(time.hoursNow, 2520);
  near(time.hoursBeforeCaution, 806.4);
  near(time.hoursSaved, 645.12);
  near(time.hoursInOnePost, 1575);
  near(time.postsWorth, 0.4096);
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
  near(paybackMonths(costs.setUp, withOnCosts.laterYears), 8.28);
});

test('worked example: low and high results', () => {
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

  // More posts than the time freed: warn, and claim nothing.
  const tooMany = change({ postsRemoved: 1 });
  const refused = workOutCash(tooMany, workOutTime(tooMany), workOutCosts(tooMany));
  assert.equal(refused.tooManyPosts, true);
  assert.equal(refused.saved, 0);

  // Extra work with no posts removed must not set off the warning.
  const slower = change({ minutesWithAgent: 20 });
  assert.equal(workOutCash(slower, workOutTime(slower), workOutCosts(slower)).tooManyPosts, false);
});

test('payback: none needed, and never', () => {
  assert.equal(paybackMonths(0, 500), 0);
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
});

test('reading what people type', () => {
  assert.equal(readNumber('£30,000'), 30000);
  assert.equal(readNumber(' 37.5 '), 37.5);
  assert.equal(readNumber('80%'), 80);
  for (const bad of ['30k', '1,5', 'ten', '-', '.', '1.2.3']) assert.ok(Number.isNaN(readNumber(bad)), bad);
});

test('impossible figures get a clear message', () => {
  assert.equal(checkField('sharePercent', '120').error, 'The share the agent can handle cannot be above 100.');
  assert.equal(checkField('people', '0').error, 'The number of employees must be more than 0.');
  assert.equal(checkField('runningCost', '-5').error, 'The running cost cannot be below 0.');
  assert.equal(checkField('setUpCost', '0').value, 0);
  assert.equal(checkField('salary', '').empty, true);
  assert.ok(checkAll({ salary: '30000', salaryWithOnCosts: '20000' }).errors.salaryWithOnCosts);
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
const readProject = (name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8'));

test('project files are complete, and hold no staff costs', () => {
  const files = readdirSync(folder).filter((name) => name !== 'index.json');
  assert.deepEqual([...listed].sort(), files.sort(), 'index.json must list every project file');
  for (const name of listed) {
    assert.doesNotMatch(readFileSync(new URL(name, folder), 'utf8'), /salary|£/i, `${name} must not hold staff costs`);
    assert.deepEqual(findProblems(readProject(name)), [], name);
  }
});

test('mistakes in a project file are found', () => {
  const problemsAfter = (damage) => {
    const project = readProject('shared-inbox-agent.json');
    project.results = [
      {
        start: '2027-03-01',
        end: '2027-03-01',
        items: 5,
        minutes_per_item: 9,
        test_data: true,
        note: 'One day',
      },
    ];
    damage(project);
    return findProblems(project).length;
  };
  assert.equal(
    problemsAfter(() => {}),
    0,
    'a one-day result is allowed',
  );
  assert.ok(
    problemsAfter((p) => {
      delete p.starts;
    }),
  );
  assert.ok(
    problemsAfter((p) => {
      delete p.versions[0].forecast.share_percent;
    }),
  );
  assert.ok(
    problemsAfter((p) => {
      p.versions[0].baseline.period = 'fortnight';
    }),
  );
  assert.ok(
    problemsAfter((p) => {
      p.results[0].end = '2027-02-30';
    }),
  );
  assert.ok(
    problemsAfter((p) => {
      p.results[0].end = '2027-02-01';
    }),
  );
});
