// How a list on a page of its own is worked, the same in every plugin of mine that has one (a copy per plugin: they
// share no code). An action is declared once, as a command with its keys, and that one declaration is its shortcut
// (which the person may change), its entry in Cmd+K, its button's tooltip and its menu item.
//
// The keys, none of them while typing: J K or the arrows move, Enter is the row's own first action, N makes a new one,
// E edits, S starts a session, Backspace deletes. A list adds letters of its own; it never gives one of these another
// meaning. Rows are one tab stop (roving), marked `data-row` with their id.
//
// Motion: only what a pointer did may move, so a key's effect is there at once (`byPointer`).

import { IconButton, Tooltip } from "@earendil-works/elanor-react";
import {
	type Command,
	type CommandResult,
	useCommand,
	useCommandKeys,
	useMessageText,
} from "@earendil-works/pi-roam/v1/web";
import { type FocusEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import styles from "./list-actions.module.css";

/** The row the list's actions are for: the focused one, or the last that was while Cmd+K or nothing has the focus. */
export type ActiveRow = {
	readonly id: string | undefined;
	/** A row's own props: its mark and its tab stop. */
	readonly row: (id: string) => { readonly "data-row": string; readonly tabIndex: 0 | -1 };
	/** The list's props: follows the focus among its rows. */
	readonly list: { readonly onFocus: (event: FocusEvent<HTMLElement>) => void };
	/** Moves the focus by `step` rows; from nowhere, to the first. */
	readonly move: (step: 1 | -1) => void;
	/** Focuses the row that takes `id`'s place once it has gone. */
	readonly leave: (id: string) => void;
};

/** The active row among `ids`, in the order they show. */
export function useActiveRow(ids: readonly string[]): ActiveRow {
	const [last, setLast] = useState<string>();
	const id = last !== undefined && ids.includes(last) ? last : undefined;
	const leaving = useRef<{ readonly id: string; readonly to: string | undefined }>(undefined);
	useLayoutEffect(() => {
		const left = leaving.current;
		if (left === undefined || ids.includes(left.id)) return;
		leaving.current = undefined;
		if (left.to !== undefined) focusRow(left.to);
	}, [ids]);
	return {
		id,
		row: (each) => ({ "data-row": each, tabIndex: each === (id ?? ids[0]) ? 0 : -1 }),
		list: {
			onFocus: (event) => {
				const row = event.target.closest<HTMLElement>("[data-row]")?.dataset.row;
				if (row !== undefined) setLast(row);
			},
		},
		move: (step) => {
			const at = id === undefined ? -1 : ids.indexOf(id);
			const to = ids[at === -1 ? 0 : Math.max(0, Math.min(ids.length - 1, at + step))];
			if (to !== undefined) focusRow(to);
		},
		leave: (gone) => {
			const at = ids.indexOf(gone);
			leaving.current = { id: gone, to: ids[at + 1] ?? ids[at - 1] };
		},
	};
}

export function focusRow(id: string): void {
	const row = document.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`);
	row?.focus({ preventScroll: true });
	row?.scrollIntoView({ block: "nearest" });
}

/** An action where it can run now; `undefined` leaves its key to others and Cmd+K without it. */
export function Handle({
	command,
	run,
}: {
	readonly command: Command;
	readonly run: (() => CommandResult) | undefined;
}) {
	useCommand(command, run);
	return null;
}

/** An action's icon button: its name and first key in a tooltip. */
export function ActionButton({
	command,
	label,
	children,
	...props
}: {
	readonly command: Command;
	/** What it does to which row, for a screen reader. */
	readonly label: string;
	readonly children: ReactNode;
	readonly onClick: () => void;
	readonly disabled?: boolean;
	readonly "aria-expanded"?: boolean;
	/** 0 in the active row, so Tab goes through one row's buttons, not every row's. */
	readonly tabIndex: 0 | -1;
}) {
	const text = useMessageText();
	return (
		<Tooltip.Root>
			<Tooltip.Trigger
				render={
					<IconButton aria-label={label} density="compact" hierarchy="tertiary" {...props}>
						{children}
					</IconButton>
				}
			/>
			<Tooltip.Portal>
				<Tooltip.Positioner side="top">
					<Tooltip.Popup>
						<span className={styles.tip}>
							{text(command.title)}
							<Keys command={command} />
						</span>
					</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}

/** A command's first key as the person has it, for a tooltip, a menu item or a hint; nothing without one. */
export function Keys({ command }: { readonly command: Command }) {
	const keys = useCommandKeys(command);
	return keys === null ? null : <kbd className={styles.keys}>{keys}</kbd>;
}

let pointerAt = Number.NEGATIVE_INFINITY;
let keyAt = Number.NEGATIVE_INFINITY;

/** Follows which of pointer and keyboard acted last, until the answered stop. */
export function followInput(): () => void {
	const pointer = () => {
		pointerAt = performance.now();
	};
	const key = () => {
		keyAt = performance.now();
	};
	addEventListener("pointerdown", pointer, true);
	addEventListener("keydown", key, true);
	return () => {
		removeEventListener("pointerdown", pointer, true);
		removeEventListener("keydown", key, true);
	};
}

/** Whether what happens now follows a press of the pointer just before, not a key. */
function byPointer(): boolean {
	return pointerAt > keyAt && performance.now() - pointerAt < 1000;
}

/**
 * Rows that change places after a pointer's press glide there (their `data-row` tells them apart); none for a key, nor
 * for a person who asked for less motion. The answered ref goes on what holds the rows.
 */
export function useGlide<E extends HTMLElement>(order: unknown) {
	const holder = useRef<E>(null);
	const tops = useRef<ReadonlyMap<string, number>>(new Map());
	// biome-ignore lint/correctness/useExhaustiveDependencies: measured again whenever the order changes
	useLayoutEffect(() => {
		const element = holder.current;
		if (element === null) return;
		const origin = element.getBoundingClientRect().top;
		const now = new Map<string, number>();
		const rows = [...element.querySelectorAll<HTMLElement>("[data-row]")];
		for (const row of rows) now.set(row.dataset.row ?? "", row.getBoundingClientRect().top - origin);
		if (byPointer() && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
			for (const row of rows) {
				const before = tops.current.get(row.dataset.row ?? "");
				const moved = before === undefined ? 0 : before - (now.get(row.dataset.row ?? "") ?? before);
				if (moved !== 0) row.animate([{ transform: `translateY(${moved}px)` }, { transform: "none" }], GLIDE);
			}
		}
		tops.current = now;
	}, [order]);
	return holder;
}

const GLIDE = { duration: 220, easing: "cubic-bezier(0.645, 0.045, 0.355, 1)" } as const;
