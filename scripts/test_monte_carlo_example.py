"""Checks the figures and dots behind the pictures on pert-monte-carlo.html."""

import random
from pathlib import Path

import monte_carlo_example as example
import pytest

PAGE = Path(__file__).parent.parent / "pert-monte-carlo.html"


def test_pert_average_counts_the_likeliest_time_four_times() -> None:
    """Checked by hand: (4 + 4 x 6 + 14) / 6 = 7."""
    assert example.pert_forecast(4, 6, 14) == 7
    assert example.pert_forecast(5, 5, 5) == 5


def test_random_times_stay_in_range_and_average_near_the_pert_forecast() -> None:
    """A beta-PERT distribution has the PERT average as its mean."""
    rng = random.Random(2)
    times = [example.random_time(4, 6, 14, rng) for _ in range(5_000)]
    assert 4 <= min(times) and max(times) <= 14
    assert sum(times) / len(times) == pytest.approx(7, abs=0.1)


def test_share_within_includes_a_run_that_finishes_exactly_on_time() -> None:
    """A plan that takes 11 weeks has finished within 11 weeks."""
    runs = [10.0, 11.0, 12.0, 13.0]
    assert example.share_within(runs, 11) == 0.5
    assert example.share_within(runs, 9) == 0
    assert example.share_within(runs, 13) == 1


def test_output_matches_the_page(capsys: pytest.CaptureFixture[str]) -> None:
    """The fixed seed must keep giving the figures and the exact dots on the page."""
    example.main()
    forecast, early, late, dots = capsys.readouterr().out.splitlines()
    assert forecast == "PERT forecast for training: 7.0 weeks"
    assert early == "Finished within 11 weeks: 17%"
    assert late == "Finished within 15 weeks: 82%"
    assert dots.count("<circle") == example.DOTS

    assert dots in PAGE.read_text(encoding="utf-8")
