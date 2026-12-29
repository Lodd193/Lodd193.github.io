# Benefits calculator

Works out the staff time an AI agent could save, what that time is worth, and how much of it is actual cash. Staff costs are always typed in by the visitor. They are never stored here.

| File | What it does |
|---|---|
| `../calculator.html` | The calculator: every label and short help text |
| `../calculator-guide.html` | The guide: how to use it well, and what has been measured |
| `guide.css` | The pictures inside the guide's drop-downs |
| `fields.js` | The limits and starting figure for each box, and the error messages |
| `formulas.js` | The sums. No web page code, so it can be tested on its own |
| `format.js` | Writes numbers and dates for people |
| `projects.js` | Loads the project files and checks each one is complete |
| `guide.js` | Shows each project's forecast and results on the guide |
| `page.js` | Reads the boxes, calls the sums and shows the answers |
| `formulas.test.js` | Automatic tests. Run `npm test` from the root of the repo |
| `projects/` | One file for each project, listed in `projects/index.json` |

## Try it on your computer

From the root of the repo, run `python -m http.server`, then open <http://localhost:8000/calculator.html>. Opening the file directly will not load the projects.

## Add a project

1. Copy `projects/shared-inbox-agent.json`, rename it and change the details.
2. Add the new file name to `projects/index.json`.
3. Run `npm test` from the root of the repo. It checks that nothing is missing and that no staff costs are included.

Everything in these files is public. Each figure needs a `type`: `example` (made up), `estimate` or `measured`.

## Freeze a baseline

Set `status` to `frozen` and `frozen_on` to the date, such as `2027-02-01`. Never edit that version again. If the task changes, add a second entry to `versions`, with the `reason`. The guide shows every version.

## Add measured results

Add an entry to `results`:

    {
      "start": "2027-03-01",
      "end": "2027-05-31",
      "items": 2500,
      "minutes_per_item": 10.5,
      "test_data": false,
      "note": "Why this differs from the forecast."
    }

`minutes_per_item` is the average across all the work, including checking and correcting. The baseline's `minutes_now` must include putting mistakes right too, so that the two can be compared. Set `test_data` to `true` for anything not from real use.

## Worked example

Every figure is made up. The tests check these answers.

- Now: 15 minutes, 6 people, 8 times a day, 42 weeks of 37.5 hours
- With the agent: 9 minutes, for 80% of the work
- Salary: £30,000, or £37,500 with on-costs
- Agent: £1,200 a year to run, £8,000 to set up
- Allowing for optimism: 20% off the time saved, 20% on to the costs

| Step | Sum | Answer |
|---|---|---|
| Times a year | 6 × 8 × 5 days × 42 weeks | 10,080 |
| Hours saved before caution | 10,080 × 80% × 6 minutes ÷ 60 | 806 |
| Hours saved | 806.4 − 20% | 645 |
| Hours in one post | 37.5 × 42 | 1,575 |
| Cost of one hour | £37,500 ÷ 1,575 | £23.81 |
| Value of the time | 645.12 × £23.81 | £15,360 |
| Agent's costs | £1,440 to run, £9,600 to set up | £11,040 |
| **Potential saving, first year** | £15,360 − £11,040 | **£4,320** |
| **Potential saving, later years** | £15,360 − £1,440 | **£13,920** |
| **Actual cash, first year** | no posts removed, less the agent's costs | **−£11,040** |
