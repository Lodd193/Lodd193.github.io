// Loads the project files, and checks each one before a page uses it. The tests
// run the same check, so a mistake is found before it reaches the site.
import { getJson } from './format.js';

/**
 * A figure in a project file, and where it came from.
 * @typedef {{ value: number, type: 'example' | 'estimate' | 'measured', source: string }} Figure
 *
 * @typedef {{
 *   version: number, status: 'draft' | 'frozen', frozen_on: string | null, reason: string,
 *   baseline: {
 *     minutes_now: Figure, people: Figure, times_each: Figure, weeks_worked: Figure,
 *     period: import('./formulas.js').Period,
 *   },
 *   forecast: {
 *     minutes_with_agent: Figure, share_percent: Figure, caution_percent: Figure,
 *     running_cost_per_year: Figure, set_up_cost: Figure,
 *   },
 * }} Version
 *
 * @typedef {{
 *   start: string, end: string, items: number, minutes_per_item: number, test_data: boolean, note: string,
 * }} Result
 *
 * @typedef {{
 *   format_version: number, project: string, task: string, starts: string, ends: string,
 *   versions: Version[], results: Result[], not_in_pounds: string[],
 * }} Project
 */

/** @type {(x: unknown) => boolean} */
const isText = (x) => typeof x === 'string' && x.trim() !== '';
/** @type {(x: unknown) => boolean} */
const isAmount = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/**
 * True for a real date written like 2027-02-01, and false for 2027-02-30.
 * @param {string} text
 * @returns {boolean}
 */
export function isDate(text) {
  if (!/^\d{4}-\d\d-\d\d$/.test(text)) return false;
  const time = Date.parse(text);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text);
}

const BASELINE = ['minutes_now', 'people', 'times_each', 'weeks_worked'];
const FORECAST = ['minutes_with_agent', 'share_percent', 'caution_percent', 'running_cost_per_year', 'set_up_cost'];

/**
 * Returns a list of problems in plain words. An empty list means the file is fine.
 * @param {any} project What the file holds. Nothing about it can be relied on yet.
 * @returns {string[]}
 */
export function findProblems(project) {
  /** @type {string[]} */
  const problems = [];
  /** @type {(ok: boolean, message: string) => void} */
  const check = (ok, message) => {
    if (!ok) problems.push(message);
  };

  check(project.format_version === 2, 'format_version must be 2');
  for (const key of ['project', 'task', 'starts', 'ends']) check(isText(project[key]), `${key} is missing`);
  check(Array.isArray(project.not_in_pounds), 'not_in_pounds must be a list');
  check(Array.isArray(project.versions) && project.versions.length > 0, 'versions needs at least one entry');
  check(Array.isArray(project.results), 'results must be a list, even if it is empty');
  if (problems.length > 0) return problems;

  project.versions.forEach((/** @type {any} */ version, /** @type {number} */ i) => {
    const where = `version ${i + 1}`;
    check(version.version === i + 1, `${where}: version must be ${i + 1}`);
    check(['draft', 'frozen'].includes(version.status), `${where}: status must be draft or frozen`);
    if (version.status === 'frozen') check(isDate(version.frozen_on), `${where}: frozen_on must be a real date`);
    check(isText(version.reason), `${where}: reason is missing`);
    check(
      ['day', 'week', 'month', 'year'].includes(version.baseline?.period),
      `${where}: period must be day, week, month or year`,
    );

    /** @type {(figure: any, name: string) => void} */
    const checkFigure = (figure, name) => {
      check(isAmount(figure?.value), `${where}: ${name} needs a value of 0 or more`);
      check(['example', 'estimate', 'measured'].includes(figure?.type), `${where}: ${name} needs a type`);
      check(isText(figure?.source), `${where}: ${name} needs a source`);
    };
    BASELINE.forEach((name) => checkFigure(version.baseline?.[name], name));
    FORECAST.forEach((name) => checkFigure(version.forecast?.[name], name));
  });

  project.results.forEach((/** @type {any} */ result, /** @type {number} */ i) => {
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

/**
 * Every usable project, by file name. A file with problems is left out.
 * @returns {Promise<Record<string, Project>>}
 */
export async function loadProjects() {
  /** @type {string[]} */
  const files = await getJson('projects/index.json');
  const loaded = await Promise.all(files.map((file) => getJson(`projects/${file}`)));
  /** @type {Record<string, Project>} */
  const projects = {};
  files.forEach((file, i) => {
    const problems = findProblems(loaded[i]);
    if (problems.length === 0) projects[file] = loaded[i];
    else console.error(`${file} was left out:`, problems);
  });
  return projects;
}
