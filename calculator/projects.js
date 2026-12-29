// Loads the project files, and checks each one before a page uses it. The tests
// run the same check, so a mistake is found before it reaches the site.
import { getJson } from './format.js';

const isText = (x) => typeof x === 'string' && x.trim() !== '';
const isAmount = (x) => Number.isFinite(x) && x >= 0;

/** True for a real date written like 2027-02-01, and false for 2027-02-30. */
export function isDate(text) {
  if (!/^\d{4}-\d\d-\d\d$/.test(text)) return false;
  const time = Date.parse(text);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text);
}

const BASELINE = ['minutes_now', 'people', 'times_each', 'weeks_worked'];
const FORECAST = ['minutes_with_agent', 'share_percent', 'caution_percent', 'running_cost_per_year', 'set_up_cost'];

/** Returns a list of problems in plain words. An empty list means the file is fine. */
export function findProblems(project) {
  const problems = [];
  const check = (ok, message) => {
    if (!ok) problems.push(message);
  };

  check(project.format_version === 2, 'format_version must be 2');
  for (const key of ['project', 'task', 'starts', 'ends']) check(isText(project[key]), `${key} is missing`);
  check(Array.isArray(project.not_in_pounds), 'not_in_pounds must be a list');
  check(Array.isArray(project.versions) && project.versions.length > 0, 'versions needs at least one entry');
  check(Array.isArray(project.results), 'results must be a list, even if it is empty');
  if (problems.length > 0) return problems;

  project.versions.forEach((version, i) => {
    const where = `version ${i + 1}`;
    check(version.version === i + 1, `${where}: version must be ${i + 1}`);
    check(['draft', 'frozen'].includes(version.status), `${where}: status must be draft or frozen`);
    if (version.status === 'frozen') check(isDate(version.frozen_on), `${where}: frozen_on must be a real date`);
    check(isText(version.reason), `${where}: reason is missing`);
    check(
      ['day', 'week', 'month', 'year'].includes(version.baseline?.period),
      `${where}: period must be day, week, month or year`,
    );

    const checkFigure = (figure, name) => {
      check(isAmount(figure?.value), `${where}: ${name} needs a value of 0 or more`);
      check(['example', 'estimate', 'measured'].includes(figure?.type), `${where}: ${name} needs a type`);
      check(isText(figure?.source), `${where}: ${name} needs a source`);
    };
    BASELINE.forEach((name) => checkFigure(version.baseline?.[name], name));
    FORECAST.forEach((name) => checkFigure(version.forecast?.[name], name));
  });

  project.results.forEach((result, i) => {
    const where = `result ${i + 1}`;
    const datesAreReal = isDate(result.start) && isDate(result.end);
    check(datesAreReal, `${where}: start and end must be real dates`);
    if (datesAreReal) check(result.start <= result.end, `${where}: end is before start`);
    check(isAmount(result.items) && result.items > 0, `${where}: items must be more than 0`);
    check(isAmount(result.minutes_per_item), `${where}: minutes_per_item is missing`);
    check(typeof result.test_data === 'boolean', `${where}: test_data must be true or false`);
    check(isText(result.note), `${where}: note must explain the difference from the forecast`);
  });
  return problems;
}

/** Every usable project, by file name. A file with problems is left out. */
export async function loadProjects() {
  const files = await getJson('projects/index.json');
  const loaded = await Promise.all(files.map((file) => getJson(`projects/${file}`)));
  const projects = {};
  files.forEach((file, i) => {
    const problems = findProblems(loaded[i]);
    if (problems.length === 0) projects[file] = loaded[i];
    else console.error(`${file} was left out:`, problems);
  });
  return projects;
}
