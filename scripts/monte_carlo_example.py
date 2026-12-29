"""Works out the Monte Carlo picture on pert-monte-carlo.html and prints its dots.

The plan is made up. Run it with: python scripts/monte_carlo_example.py
"""

import random
from collections import Counter

RUNS = 10_000
DOTS = 100

# Weeks for each task: best, likeliest, worst
TASKS: dict[str, tuple[float, float, float]] = {
    "Set up the system": (2, 3, 7),
    "Train the team": (4, 6, 14),
    "Switch over": (1, 2, 6),
}


def pert_forecast(best: float, likely: float, worst: float) -> float:
    """Return the PERT average, which counts the likeliest time four times."""
    return (best + 4 * likely + worst) / 6


def random_time(best: float, likely: float, worst: float, rng: random.Random) -> float:
    """Pick a random time from the range.

    Times near the likeliest come up most (a beta-PERT distribution).
    """
    spread = worst - best
    a = 1 + 4 * (likely - best) / spread
    b = 1 + 4 * (worst - likely) / spread
    return best + spread * rng.betavariate(a, b)


def run_plan(rng: random.Random) -> list[float]:
    """Run the whole plan many times and return how long each run took, shortest first."""
    return sorted(
        sum(random_time(*task, rng) for task in TASKS.values()) for _ in range(RUNS)
    )


def share_within(runs: list[float], weeks: float) -> float:
    """Return the share of runs that finished within this many weeks, from 0 to 1."""
    return sum(run <= weeks for run in runs) / len(runs)


def draw_dots(runs: list[float], rng: random.Random) -> list[str]:
    """Return the picture's dots as SVG circles.

    Each dot stands for 100 runs. Dots pile up two abreast above the week they finished in.
    """
    step = RUNS // DOTS
    dots = runs[step // 2 :: step]
    rng.shuffle(dots)  # So they land in a random order when the picture plays

    piles: Counter[int] = Counter()
    circles = []
    for run in dots:
        week = int(run)
        number = piles[week]
        piles[week] += 1
        x = 20 + (week - 8) * 30 + (8 if number % 2 == 0 else 22)
        y = 150 - number // 2 * 13.5
        late = ' class="late"' if run > 15 else ""
        circles.append(f'<circle{late} cx="{x}" cy="{y:g}" r="5.6"/>')
    return circles


def main() -> None:
    """Print the figures and the dots that the page shows."""
    rng = random.Random(1)  # The same dots every time
    runs = run_plan(rng)

    print(
        "PERT forecast for training:", pert_forecast(*TASKS["Train the team"]), "weeks"
    )
    for week in (11, 15):
        print(f"Finished within {week} weeks: {share_within(runs, week):.0%}")
    print("".join(draw_dots(runs, rng)))


if __name__ == "__main__":
    main()
