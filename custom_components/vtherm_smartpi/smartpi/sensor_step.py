"""Step of the temperature sensor, read on its recent samples."""
from __future__ import annotations

from typing import Iterable, Sequence

SENSOR_STEP_WINDOW_S = 3600.0
SENSOR_STEP_FLOOR_C = 0.01


def step_of(values: Sequence[float]) -> float:
    """Step of a sensor from its successive ``values``: the smallest change between two of them that comes back at
    least once (changes compared to 0.0001 C), the smallest change when none comes back, 0 without any change.

    A single odd change (a value of another source, a rounding of an offset) is not the step of the sensor: taken as
    the step it would make a coarse sensor look fine."""
    changes = [abs(b - a) for a, b in zip(values, values[1:]) if b != a]
    if not changes:
        return 0.0
    seen: set[float] = set()
    repeated: set[float] = set()
    for change in changes:
        key = round(change, 4)
        (repeated if key in seen else seen).add(key)
    repeated.discard(0.0)
    return min(repeated) if repeated else min(changes)


def sensor_step(history: Iterable[tuple[float, float]]) -> float:
    """Step of the sensor (``step_of``) on the samples of the last hour of ``history`` ((time s, value) pairs, oldest
    first), ``SENSOR_STEP_FLOOR_C`` at least (also without any change)."""
    samples = list(history or [])
    if not samples:
        return SENSOR_STEP_FLOOR_C
    t_last = samples[-1][0]
    step = step_of([v for t, v in samples if t >= t_last - SENSOR_STEP_WINDOW_S])
    return max(step, SENSOR_STEP_FLOOR_C) if step > 0.0 else SENSOR_STEP_FLOOR_C
