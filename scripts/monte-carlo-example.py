"""Works out the Monte Carlo picture on pert-monte-carlo.html and prints its dots.

The plan is made up. Run it with: python scripts/monte-carlo-example.py
"""
import random

RUNS = 10_000
DOTS = 100

# Weeks for each task: best, likeliest, worst
TASKS = {
    "Set up the system": (2, 3, 7),
    "Train the team": (4, 6, 14),
    "Switch over": (1, 2, 6),
}


def pert_forecast(best, likely, worst):
    """The PERT average, which counts the likeliest time four times."""
    return (best + 4 * likely + worst) / 6


def random_time(best, likely, worst):
    """Pick a random time from the range. Times near the likeliest come up most (a beta-PERT distribution)."""
    spread = worst - best
    a = 1 + 4 * (likely - best) / spread
    b = 1 + 4 * (worst - likely) / spread
    return best + spread * random.betavariate(a, b)


random.seed(1)  # The same dots every time
runs = sorted(sum(random_time(*task) for task in TASKS.values()) for _ in range(RUNS))

print("PERT forecast for training:", pert_forecast(*TASKS["Train the team"]), "weeks")
for week in (11, 15):
    print(f"Finished within {week} weeks: {sum(run <= week for run in runs) / RUNS:.0%}")

# Each dot stands for 100 runs. Dots pile up two abreast above the week they finished in.
dots = runs[RUNS // DOTS // 2 :: RUNS // DOTS]
random.shuffle(dots)  # So they land in a random order when the picture plays
piles = {}
for run in dots:
    week = int(run)
    number = piles.get(week, 0)
    piles[week] = number + 1
    x = 20 + (week - 8) * 30 + (8 if number % 2 == 0 else 22)
    y = 150 - number // 2 * 13.5
    late = ' class="late"' if run > 15 else ""
    print(f'<circle{late} cx="{x}" cy="{y:g}" r="5.6"/>', end="")
print()
