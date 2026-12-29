// Every figure a visitor can enter: its limits, and the message shown when a
// figure is not possible. The labels and help text are in calculator.html.
//
//   start  the figure already in the box. Leave it out for an empty box.
//          Staff costs must never have one: the visitor always enters those.

/**
 * @typedef {'minutesNow' | 'people' | 'timesEach' | 'salary' | 'salaryWithOnCosts' | 'fullTimeHours' | 'weeksWorked'
 *   | 'minutesWithAgent' | 'sharePercent' | 'runningCost' | 'setUpCost' | 'redoPercentNow' | 'redoPercentAfter'
 *   | 'redoMinutes' | 'cautionPercent' | 'costUpliftPercent' | 'rangePercent' | 'postsRemoved'} FieldId
 *
 * `above` means the figure must be more than `min`, not equal to it.
 * @typedef {{ name: string, min: number, above?: boolean, max: number, start?: number }} Field
 */

/** @type {Record<FieldId, Field>} */
export const FIELDS = {
  minutesNow: { name: 'time the task takes now', min: 0, above: true, max: 10000 },
  people: { name: 'number of employees', min: 0, above: true, max: 1000000 },
  timesEach: { name: 'number of times each person does it', min: 0, above: true, max: 100000 },

  salary: { name: 'salary without on-costs', min: 0, above: true, max: 1000000 },
  salaryWithOnCosts: { name: 'salary with on-costs', min: 0, above: true, max: 2000000 },
  fullTimeHours: { name: 'full-time hours a week', min: 0, above: true, max: 100, start: 37.5 },
  weeksWorked: { name: 'weeks worked a year', min: 0, above: true, max: 52, start: 42 },

  minutesWithAgent: { name: 'time with the agent', min: 0, max: 10000 },
  sharePercent: { name: 'share the agent can handle', min: 0, max: 100 },

  runningCost: { name: 'running cost', min: 0, max: 100000000 },
  setUpCost: { name: 'set-up cost', min: 0, max: 100000000 },

  redoPercentNow: { name: 'work redone now', min: 0, max: 100, start: 0 },
  redoPercentAfter: { name: 'work redone with the agent', min: 0, max: 100, start: 0 },
  redoMinutes: { name: 'time to put one mistake right', min: 0, max: 10000, start: 0 },
  cautionPercent: { name: 'reduction to the time saved', min: 0, max: 100, start: 20 },
  costUpliftPercent: { name: 'addition to the agent’s costs', min: 0, max: 1000, start: 20 },
  rangePercent: { name: 'range for the low and high results', min: 0, max: 100, start: 25 },
  postsRemoved: { name: 'posts that will be removed', min: 0, max: 1000000, start: 0 },
};

export const FIELD_IDS = /** @type {FieldId[]} */ (Object.keys(FIELDS));

// Hours can be worked out from the task alone. Money needs these as well.
// Two boxes hold nothing up if they are empty: the salary without on-costs,
// and the range for the low and high results.
/** @type {FieldId[]} */
export const NEEDED_FOR_TIME = [
  'minutesNow',
  'people',
  'timesEach',
  'fullTimeHours',
  'weeksWorked',
  'minutesWithAgent',
  'sharePercent',
  'redoPercentNow',
  'redoPercentAfter',
  'redoMinutes',
  'cautionPercent',
];
/** @type {FieldId[]} */
export const NEEDED_FOR_MONEY = ['salaryWithOnCosts', 'runningCost', 'setUpCost', 'costUpliftPercent', 'postsRemoved'];

/**
 * Turn what someone typed, such as "£30,000", into a number. NaN if it is not one.
 * @param {string} text
 * @returns {number}
 */
export function readNumber(text) {
  const tidy = text.replace(/[£%\s]/g, '');
  const looksRight = /^-?(\d+|\d{1,3}(,\d{3})+)?(\.\d+)?$/.test(tidy) && /\d/.test(tidy);
  return looksRight ? Number(tidy.replaceAll(',', '')) : NaN;
}

/**
 * Check one box. Returns { value } or { error }, or { empty: true }.
 * @param {FieldId} id
 * @param {string} text
 * @returns {{ value?: number, error?: string, empty?: boolean }}
 */
export function checkField(id, text) {
  const { name, min, above, max } = FIELDS[id];
  if (text.trim() === '') return { empty: true };

  const value = readNumber(text);
  if (Number.isNaN(value)) return { error: `Enter the ${name} as a number, such as 1,250 or 7.5.` };
  if (above && value <= min) return { error: `The ${name} must be more than ${min}.` };
  if (value < min) return { error: `The ${name} cannot be below ${min}.` };
  if (value > max) return { error: `The ${name} cannot be above ${max.toLocaleString('en-GB')}.` };
  return { value };
}

/**
 * Check every box together. `texts` holds what was typed, by field.
 * Returns the usable values, the errors, and the fields still empty.
 * @param {Partial<Record<FieldId, string>>} texts
 */
export function checkAll(texts) {
  /** @type {Partial<Record<FieldId, number>>} */
  const values = {};
  /** @type {Partial<Record<FieldId, string>>} */
  const errors = {};
  /** @type {FieldId[]} */
  const empty = [];
  for (const id of FIELD_IDS) {
    const checked = checkField(id, texts[id] ?? '');
    if (checked.empty) empty.push(id);
    else if (checked.error) errors[id] = checked.error;
    else values[id] = checked.value;
  }
  const { salary, salaryWithOnCosts } = values;
  if (salary !== undefined && salaryWithOnCosts !== undefined && salaryWithOnCosts < salary) {
    errors.salaryWithOnCosts = 'The salary with on-costs cannot be lower than the salary without them.';
    delete values.salaryWithOnCosts;
  }
  return { values, errors, empty };
}
