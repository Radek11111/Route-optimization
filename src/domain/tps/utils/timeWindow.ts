import { Point } from "@/domain/types/Point";

const MINUTES_PER_DAY = 1440;

type TimeWindow = NonNullable<Point["timeWindow"]>;

export function isWindowOpen({ start, end }: TimeWindow, time: number) {
  const clock = time % MINUTES_PER_DAY;

  return start > end
    ? clock >= start || clock <= end
    : clock >= start && clock <= end;
}

/** Minutes until the window is open, possibly on the next day. */
export function getMinutesUntilOpen(window: TimeWindow, time: number) {
  if (isWindowOpen(window, time)) return 0;

  return (
    (window.start - (time % MINUTES_PER_DAY) + MINUTES_PER_DAY) %
    MINUTES_PER_DAY
  );
}

export function getMinutesSinceClose(window: TimeWindow, time: number) {
  return (
    ((time % MINUTES_PER_DAY) - window.end + MINUTES_PER_DAY) % MINUTES_PER_DAY
  );
}
