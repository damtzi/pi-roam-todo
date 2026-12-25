import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { byDay, untilMidnight } from "../days.ts";

const at = (...when: [number, number, number, number, number]) => new Date(...when).getTime() as EpochMs;
const todo = (id: string, added: EpochMs, done = false) => ({ id, text: id, added, done });

it("splits at midnight, the open ones first", () => {
	const now = new Date(2027, 0, 1, 0, 30);
	const days = byDay(
		[
			todo("done", at(2027, 0, 1, 0, 20), true),
			todo("now", at(2027, 0, 1, 0, 0)),
			todo("late", at(2026, 11, 31, 23, 59)),
			todo("old", at(2026, 11, 30, 23, 59)),
		],
		now,
	);
	const ids = Object.values(days).map((group) => group.map(({ id }: { id: string }) => id));
	assert.deepEqual(ids, [["now", "done"], ["late"], ["old"]]);
	assert.equal(untilMidnight(now), 23.5 * 60 * 60 * 1000);
});
