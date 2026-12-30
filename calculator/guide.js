// Fills in "What has been measured so far" on calculator-guide.html.
import { FIELDS } from './fields.js';
import { workOutTime, compareWithForecast } from './formulas.js';
import { whole, decimal, date, make } from './format.js';
import { loadProjects } from './projects.js';

/** @typedef {import('./projects.js').Project} Project */
/** @typedef {import('./projects.js').Version} Version */
/** @typedef {import('./projects.js').Figure} Figure */

/** @type {(text: string) => string} */
const lowerFirst = (text) => text[0].toLowerCase() + text.slice(1);

/**
 * The forecast in one version of a project's file, in hours a year.
 * @param {Version} version
 * @returns {number}
 */
const forecastHours = ({ baseline, forecast }) =>
  workOutTime({
    minutesNow: baseline.minutes_now.value,
    people: baseline.people.value,
    timesEach: baseline.times_each.value,
    period: baseline.period,
    weeksWorked: baseline.weeks_worked.value,
    fullTimeHours: /** @type {number} */ (FIELDS.fullTimeHours.start),
    minutesWithAgent: forecast.minutes_with_agent.value,
    sharePercent: forecast.share_percent.value,
    cautionPercent: forecast.caution_percent.value,
    redoPercentNow: 0,
    redoPercentAfter: 0,
    redoMinutes: 0,
  }).hoursSaved;

const typeWord = { example: 'made up', estimate: 'estimate', measured: 'measured' };
/** @type {(figure: Figure, unit: string) => string} */
const withType = (figure, unit) => `${decimal(figure.value)}${unit} (${typeWord[figure.type]})`;

/**
 * A table that becomes a list of labelled lines on a phone (see calculator.css).
 * @param {string} name
 * @param {string[]} headings
 * @param {string[][]} rows
 */
const table = (name, headings, rows) => {
  const caption = make('caption', name);
  caption.className = 'calc-hidden';
  const head = headings.map((text) => {
    const cell = make('th', text);
    cell.scope = 'col';
    return cell;
  });
  const body = rows.map((row) =>
    make(
      'tr',
      '',
      row.map((text, i) =>
        make('td', '', [
          make('b', headings[i]), // only shown on a phone, where the headings are hidden
          make('span', text),
        ]),
      ),
    ),
  );
  const element = make('table', '', [caption, make('thead', '', [make('tr', '', head)]), make('tbody', '', body)]);
  element.className = 'calc-stack';
  return element;
};

/**
 * One project's forecast versions and results. Visitors cannot edit these.
 * @param {Project} project
 * @returns {HTMLElement[]}
 */
const projectRecord = (project) => {
  /** @type {HTMLElement[]} */
  const parts = [
    make('h3', project.project),
    make('p', `${project.task} It starts when ${lowerFirst(project.starts)} It ends when ${lowerFirst(project.ends)}`),
  ];
  if (project.results.length === 0) {
    parts.push(make('p', `Not measured yet: the ${project.project.toLowerCase()} has no real results yet.`));
  }

  parts.push(make('h4', 'Forecast'));
  const versions = project.versions.map((v) => [
    `Version ${v.version}`,
    v.status === 'frozen' && v.frozen_on ? `Frozen on ${date(v.frozen_on)}` : 'Draft',
    withType(v.baseline.minutes_now, ' minutes'),
    withType(v.forecast.minutes_with_agent, ' minutes'),
    `${whole(forecastHours(v))} hours a year`,
  ]);
  parts.push(
    table('Forecast versions', ['Version', 'Status', 'Time now', 'Time with agent', 'Forecast saving'], versions),
  );
  parts.push(...project.versions.map((v) => make('p', `Version ${v.version}: ${v.reason}`)));

  if (project.results.length > 0) {
    parts.push(make('h4', 'Measured results'));
    // Always compare with the first version, and with the newest if it changed.
    const compareTo = [...new Set([project.versions[0], project.versions[project.versions.length - 1]])];
    for (const result of project.results) {
      const rows = compareTo.map((v) => {
        const c = compareWithForecast(v.baseline.minutes_now.value, forecastHours(v), result);
        return [
          `Version ${v.version}`,
          `${whole(c.forecastHours)} hours`,
          `${whole(c.hoursSaved)} hours`,
          c.percentOfForecast === null ? '–' : `${whole(c.percentOfForecast)}%`,
        ];
      });
      const title = `${date(result.start)} to ${date(result.end)}`;
      parts.push(make('h4', result.test_data ? `${title}: made-up test data, not a real saving` : title));
      parts.push(
        table(
          `Results, ${title}`,
          ['Compared with', 'Forecast for this period', 'Measured', 'Share of forecast'],
          rows,
        ),
      );
      parts.push(make('p', result.note));
    }
  }

  parts.push(make('h4', 'What pounds leave out'));
  parts.push(make('p', 'These matter as much as time, and will be measured before and after:'));
  parts.push(
    make(
      'ul',
      '',
      project.not_in_pounds.map((text) => make('li', text)),
    ),
  );
  return parts;
};

const box = /** @type {HTMLElement} */ (document.getElementById('record'));
try {
  const projects = await loadProjects();
  box.replaceChildren(...Object.values(projects).flatMap(projectRecord));
} catch (error) {
  console.error(error);
  box.replaceChildren(make('p', 'The project results did not load. Try again later.'));
}
