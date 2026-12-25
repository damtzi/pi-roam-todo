// The notes by the day they were added, as this device's clock and time zone tell days.

import type { Todo } from "./contract.ts";

export type Days = Readonly<Record<"today" | "yesterday" | "earlier", readonly Todo[]>>;

/** `todos` by day at `now`: in each group the open ones first, then the done, each in the order given. */
export function byDay(todos: readonly Todo[], now: Date): Days {
	const today = dayStart(now, 0);
	const yesterday = dayStart(now, -1);
	const ordered = [...todos.filter(({ done }) => !done), ...todos.filter(({ done }) => done)];
	return {
		today: ordered.filter(({ added }) => added >= today),
		yesterday: ordered.filter(({ added }) => added >= yesterday && added < today),
		earlier: ordered.filter(({ added }) => added < yesterday),
	};
}

/** Milliseconds from `now` to the next midnight. */
export function untilMidnight(now: Date): number {
	return dayStart(now, 1) - now.getTime();
}

/** When the day `days` from `now`'s starts (by the calendar: a day may have 23 or 25 hours). */
function dayStart(now: Date, days: number): number {
	return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).getTime();
}
