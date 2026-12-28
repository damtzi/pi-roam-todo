// The list's view: a field to note something down, then Today, Yesterday and Earlier. Its notes are worked with the keys
// every list of mine has (list-actions.tsx), and a deleted note can be brought back for a moment.

import { Button, Checkbox, Heading, Input, Text } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT, reportError, type SessionId } from "@earendil-works/pi-roam/v1";
import {
	DeleteIcon,
	EditIcon,
	ErrorLine,
	ForumIcon,
	type ThingViewProps,
	useAction,
	useLinks,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Todo, TodoKind } from "./contract.ts";
import { byDay, untilMidnight } from "./days.ts";
import { ActionButton, focusRow, Handle, Keys, useActiveRow, useGlide } from "./list-actions.tsx";
import { messages } from "./messages.ts";
import { StartSession } from "./start-session.tsx";
import styles from "./todo.module.css";
import { ACTIONS } from "./todo-actions.ts";

export const TODO_READ = ["todos", "started"] as const;

const GROUPS = ["today", "yesterday", "earlier"] as const;

type Edit = NonNullable<ThingViewProps<typeof TodoKind, typeof TODO_READ>["held"]["can"]["edit"]>;

/** What is open in a note's row: one at a time in the list. */
type Open = { readonly id: string; readonly part: "start" | "edit" };

export function TodoScreen({ held, workspace }: ThingViewProps<typeof TodoKind, typeof TODO_READ>) {
	const { t } = useMessages(messages);
	const { todos, started } = held.data;
	const sessions = useMemo(() => new Map(started.map(({ id, session }) => [id, session])), [started]);
	const edit = held.can.edit;
	const deleting = useDeleting(edit);
	const now = useToday();
	const gone = deleting.note?.id;
	const days = useMemo(
		() => byDay(gone === undefined ? todos : todos.filter(({ id }) => id !== gone), now),
		[todos, now, gone],
	);
	const shown = useMemo(() => GROUPS.flatMap((group) => days[group]), [days]);
	const ids = useMemo(() => shown.map(({ id }) => id), [shown]);
	const active = useActiveRow(ids);
	const glide = useGlide<HTMLDivElement>(ids);
	const [open, setOpen] = useState<Open>();
	const action = useAction(edit);
	const links = useLinks();
	const field = useRef<HTMLInputElement>(null);
	const note = shown.find(({ id }) => id === active.id);
	const toggle = (id: string, part: Open["part"]) =>
		setOpen((current) => (current?.id === id && current.part === part ? undefined : { id, part }));
	const close = (id: string) => {
		setOpen(undefined);
		focusRow(id);
	};
	const setDone = ({ id }: Todo, done: boolean) => void action.run(async (ctx) => edit?.setDone({ id, done }, ctx));
	const remove = (each: Todo) => {
		active.leave(each.id);
		deleting.start(each);
	};
	// An action on the active note, while there is one and the reader may change the list.
	const on = (run: (note: Todo) => void) => (edit === undefined || note === undefined ? undefined : () => run(note));
	return (
		<div className={styles.screen}>
			<Handle command={ACTIONS.next} run={ids.length === 0 ? undefined : () => active.move(1)} />
			<Handle command={ACTIONS.previous} run={ids.length === 0 ? undefined : () => active.move(-1)} />
			<Handle command={ACTIONS.new} run={edit === undefined ? undefined : () => field.current?.focus()} />
			<Handle command={ACTIONS.toggle} run={on((each) => setDone(each, !each.done))} />
			<Handle command={ACTIONS.edit} run={on(({ id }) => setOpen({ id, part: "edit" }))} />
			<Handle command={ACTIONS.start} run={on(({ id }) => setOpen({ id, part: "start" }))} />
			<Handle command={ACTIONS.delete} run={on(remove)} />
			<Handle command={ACTIONS.undo} run={deleting.note === undefined ? undefined : deleting.undo} />
			<Heading level={1} size={3}>
				{t("todo")}
			</Heading>
			{edit === undefined ? null : (
				<NewTodo edit={edit} field={field} onLeave={() => (ids[0] === undefined ? undefined : focusRow(ids[0]))} />
			)}
			<ErrorLine text={action.error} />
			<div className={styles.groups} ref={glide} {...active.list}>
				{GROUPS.map((group) =>
					group !== "today" && days[group].length === 0 ? null : (
						<section className={styles.group} data-todo-group={group} key={group}>
							<Heading className={styles.title} level={2} size={6}>
								{t(group)}
							</Heading>
							{days[group].length === 0 ? (
								<Text className={styles.none}>{t("nothingToday")}</Text>
							) : (
								<ul className={styles.list}>
									{days[group].map((todo) => {
										const { id } = todo;
										const { tabIndex, ...row } = active.row(id);
										return (
											<li
												className={styles.item}
												key={id}
												{...row}
												onKeyDown={(event) => {
													// The row's own keys, not its buttons': Enter its first action, Space its box.
													if (event.target !== event.currentTarget) return;
													if (event.key !== "Enter" && event.key !== " ") return;
													event.preventDefault();
													const session = sessions.get(id);
													if (event.key === " ") setDone(todo, !todo.done);
													else if (session !== undefined)
														links.open({ kind: "workspace", workspace: session });
													else toggle(id, "start");
												}}
												tabIndex={tabIndex}
											>
												<TodoRow
													edit={edit}
													editing={open?.id === id && open.part === "edit"}
													onClose={() => close(id)}
													onDelete={() => remove(todo)}
													onDone={(done) => setDone(todo, done)}
													onEdit={() => toggle(id, "edit")}
													onStart={() => toggle(id, "start")}
													session={sessions.get(id)}
													showDate={group === "earlier"}
													starting={open?.id === id && open.part === "start"}
													tabIndex={tabIndex}
													todo={todo}
												/>
												{open?.id === id && open.part === "start" && edit !== undefined ? (
													<StartSession
														note={id}
														onClose={() => close(id)}
														onStarted={(session, ctx) => edit.setSession({ id, session }, ctx)}
														text={todo.text}
														workspace={workspace}
													/>
												) : null}
											</li>
										);
									})}
								</ul>
							)}
						</section>
					),
				)}
			</div>
			{deleting.note === undefined ? null : (
				<output className={styles.undo} key={deleting.note.id}>
					<span className={styles.undoText}>{t("deleted", deleting.note.text)}</span>
					<Button density="compact" hierarchy="tertiary" onClick={deleting.undo}>
						{t("undo")}
						<Keys command={ACTIONS.undo} />
					</Button>
				</output>
			)}
		</div>
	);
}

/** How long a deleted note can be brought back. */
const UNDO_MS = 6000;

/**
 * A note being deleted: hidden at once, gone from the list once Undo's time is over, another is deleted or the page is
 * left. A page closed before that keeps the note: better one too many than one lost.
 */
function useDeleting(edit: Edit | undefined) {
	const [note, setNote] = useState<Todo>();
	const waiting = useRef<{ readonly id: string; readonly timer: ReturnType<typeof setTimeout> }>(undefined);
	const latest = useRef(edit);
	useLayoutEffect(() => {
		latest.current = edit;
	});
	const finish = useCallback(async () => {
		const { id, timer } = waiting.current ?? {};
		if (id === undefined) return;
		clearTimeout(timer);
		waiting.current = undefined;
		try {
			await latest.current?.remove({ id }, BACKGROUND_CONTEXT);
		} catch (error) {
			reportError("todo: a note wasn't deleted", error, BACKGROUND_CONTEXT);
		}
		setNote((current) => (current?.id === id ? undefined : current));
	}, []);
	useEffect(() => () => void finish(), [finish]);
	return {
		note,
		start: (each: Todo) => {
			void finish();
			waiting.current = { id: each.id, timer: setTimeout(() => void finish(), UNDO_MS) };
			setNote(each);
		},
		undo: () => {
			const { id, timer } = waiting.current ?? {};
			if (id === undefined) return;
			clearTimeout(timer);
			waiting.current = undefined;
			setNote(undefined);
			requestAnimationFrame(() => focusRow(id));
		},
	};
}

/** The field: Enter or Add notes it down, a refused note stays in it; Escape or Down goes to the notes. */
function NewTodo({
	edit,
	field,
	onLeave,
}: {
	readonly edit: Edit;
	readonly field: React.RefObject<HTMLInputElement | null>;
	readonly onLeave: () => void;
}) {
	const { t } = useMessages(messages);
	const action = useAction(edit);
	const [text, setText] = useState("");
	const trimmed = text.trim();
	return (
		<>
			<form
				className={styles.add}
				onSubmit={(event) => {
					event.preventDefault();
					if (trimmed === "" || action.pending) return;
					void action.run(async (ctx) => {
						await edit.add({ text: trimmed }, ctx);
						// What was typed meanwhile stays.
						setText((current) => (current === text ? "" : current));
					});
				}}
			>
				<div className={styles.field}>
					<Input
						aria-label={t("placeholder")}
						maxLength={1000}
						onChange={(event) => setText(event.target.value)}
						onKeyDown={(event) => {
							if (event.key !== "Escape" && event.key !== "ArrowDown") return;
							event.preventDefault();
							event.currentTarget.blur();
							onLeave();
						}}
						placeholder={t("placeholder")}
						ref={field}
						value={text}
					/>
					{text === "" ? (
						<span aria-hidden="true" className={styles.hint}>
							<Keys command={ACTIONS.new} />
						</span>
					) : null}
				</div>
				<Button disabled={trimmed === ""} pending={action.pending} type="submit">
					{t("add")}
				</Button>
			</form>
			<ErrorLine text={action.error} />
		</>
	);
}

function TodoRow({
	todo,
	edit,
	showDate,
	session,
	starting,
	editing,
	tabIndex,
	onDone,
	onStart,
	onEdit,
	onDelete,
	onClose,
}: {
	readonly todo: Todo;
	readonly edit: Edit | undefined;
	readonly showDate: boolean;
	readonly session: SessionId | undefined;
	readonly starting: boolean;
	readonly editing: boolean;
	readonly tabIndex: 0 | -1;
	readonly onDone: (done: boolean) => void;
	readonly onStart: () => void;
	readonly onEdit: () => void;
	readonly onDelete: () => void;
	readonly onClose: () => void;
}) {
	const { t, locale } = useMessages(messages);
	const links = useLinks();
	const label = useId();
	const { text, added, done } = todo;
	if (editing && edit !== undefined) return <EditTodo edit={edit} onClose={onClose} todo={todo} />;
	return (
		<div className={styles.row} data-done={done ? "" : undefined}>
			<Checkbox.Root
				aria-labelledby={label}
				checked={done}
				disabled={edit === undefined}
				onCheckedChange={onDone}
				tabIndex={tabIndex}
			>
				<Checkbox.Indicator />
			</Checkbox.Root>
			<div className={styles.text}>
				<span id={label}>{text}</span>
				{session === undefined ? null : (
					<a
						className={styles.session}
						href={links.href({ kind: "workspace", workspace: session })}
						tabIndex={tabIndex}
					>
						<ForumIcon />
						{t("openSession")}
					</a>
				)}
			</div>
			{showDate ? (
				<time className={styles.date} dateTime={new Date(added).toISOString()}>
					{new Date(added).toLocaleDateString(locale, { day: "numeric", month: "short" })}
				</time>
			) : null}
			{edit === undefined ? null : (
				<div className={styles.actions} data-open={starting ? "" : undefined}>
					<ActionButton
						aria-expanded={starting}
						command={ACTIONS.start}
						label={t("start", text)}
						onClick={onStart}
						tabIndex={tabIndex}
					>
						<PlayArrowIcon />
					</ActionButton>
					<ActionButton command={ACTIONS.edit} label={t("edit", text)} onClick={onEdit} tabIndex={tabIndex}>
						<EditIcon />
					</ActionButton>
					<ActionButton command={ACTIONS.delete} label={t("remove", text)} onClick={onDelete} tabIndex={tabIndex}>
						<DeleteIcon />
					</ActionButton>
				</div>
			)}
		</div>
	);
}

/** The note's text as a field in its row: Enter keeps it, Escape leaves it; a refused change stays in the field. */
function EditTodo({ todo, edit, onClose }: { readonly todo: Todo; readonly edit: Edit; readonly onClose: () => void }) {
	const { t } = useMessages(messages);
	const action = useAction(edit);
	const [text, setText] = useState(todo.text);
	const trimmed = text.trim();
	const field = useRef<HTMLInputElement>(null);
	useLayoutEffect(() => {
		field.current?.focus();
		field.current?.select();
	}, []);
	return (
		<form
			className={styles.edit}
			onSubmit={(event) => {
				event.preventDefault();
				if (trimmed === "" || action.pending) return;
				if (trimmed === todo.text) return onClose();
				void action.run(async (ctx) => {
					await edit.setText({ id: todo.id, text: trimmed }, ctx);
					onClose();
				});
			}}
		>
			<Input
				aria-label={t("noteText")}
				maxLength={1000}
				onChange={(event) => setText(event.target.value)}
				onKeyDown={(event) => {
					if (event.key !== "Escape") return;
					event.preventDefault();
					onClose();
				}}
				ref={field}
				value={text}
			/>
			<Button density="compact" disabled={trimmed === ""} pending={action.pending} type="submit">
				{t("save")}
			</Button>
			<Button density="compact" hierarchy="tertiary" onClick={onClose}>
				{t("cancel")}
			</Button>
			<ErrorLine text={action.error} />
		</form>
	);
}

/** Material's play_arrow, which Pi's icons for plugins leave out. */
function PlayArrowIcon() {
	return (
		<svg aria-hidden="true" fill="currentColor" height="1em" viewBox="0 -960 960 960" width="1em">
			<path d="M320-200v-560l440 280-440 280Z" />
		</svg>
	);
}

/** Now, as of the day's start or the page's last return: moves on at midnight, also after the device slept through it. */
function useToday(): Date {
	const [now, setNow] = useState(() => new Date());
	useEffect(() => {
		const timer = setTimeout(() => setNow(new Date()), untilMidnight(now) + 1000);
		const seen = () => {
			if (document.visibilityState === "visible" && new Date().toDateString() !== now.toDateString())
				setNow(new Date());
		};
		document.addEventListener("visibilitychange", seen);
		return () => {
			clearTimeout(timer);
			document.removeEventListener("visibilitychange", seen);
		};
	}, [now]);
	return now;
}
