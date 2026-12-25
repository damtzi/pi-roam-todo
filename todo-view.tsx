// The list's view: a field to note something down, then Today, Yesterday and Earlier.

import { Button, Checkbox, Heading, IconButton, Input, Text } from "@earendil-works/elanor-react";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	DeleteIcon,
	ErrorLine,
	ForumIcon,
	type ThingViewProps,
	useAction,
	useLinks,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useId, useMemo, useState } from "react";
import type { Todo, TodoKind } from "./contract.ts";
import { byDay, untilMidnight } from "./days.ts";
import { messages } from "./messages.ts";
import { StartSession } from "./start-session.tsx";
import styles from "./todo.module.css";

export const TODO_READ = ["todos", "started"] as const;

const GROUPS = ["today", "yesterday", "earlier"] as const;

type Edit = NonNullable<ThingViewProps<typeof TodoKind, typeof TODO_READ>["held"]["can"]["edit"]>;

export function TodoScreen({ held, workspace }: ThingViewProps<typeof TodoKind, typeof TODO_READ>) {
	const { t } = useMessages(messages);
	const { todos, started } = held.data;
	const sessions = useMemo(() => new Map(started.map(({ id, session }) => [id, session])), [started]);
	// The note a session is being started from: one at a time.
	const [starting, setStarting] = useState<string>();
	const edit = held.can.edit;
	const now = useToday();
	const days = useMemo(() => byDay(todos, now), [todos, now]);
	return (
		<div className={styles.screen}>
			<Heading level={1} size={3}>
				{t("todo")}
			</Heading>
			{edit === undefined ? null : <NewTodo edit={edit} />}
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
								{days[group].map((todo) => (
									<TodoRow
										edit={edit}
										key={todo.id}
										onStart={(on) => setStarting(on ? todo.id : undefined)}
										session={sessions.get(todo.id)}
										showDate={group === "earlier"}
										starting={starting === todo.id}
										todo={todo}
										workspace={workspace}
									/>
								))}
							</ul>
						)}
					</section>
				),
			)}
		</div>
	);
}

/** The field: Enter or Add notes it down; a refused note stays in the field. */
function NewTodo({ edit }: { readonly edit: Edit }) {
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
				<Input
					aria-label={t("placeholder")}
					maxLength={1000}
					onChange={(event) => setText(event.target.value)}
					placeholder={t("placeholder")}
					value={text}
				/>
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
	onStart,
	workspace,
}: {
	readonly todo: Todo;
	readonly edit: Edit | undefined;
	readonly showDate: boolean;
	readonly session: SessionId | undefined;
	readonly starting: boolean;
	readonly onStart: (on: boolean) => void;
	readonly workspace: WorkspaceId;
}) {
	const { t, locale } = useMessages(messages);
	const action = useAction(edit);
	const links = useLinks();
	const label = useId();
	const { id, text, added, done } = todo;
	return (
		<li className={styles.item}>
			<div className={styles.row} data-done={done ? "" : undefined}>
				<Checkbox.Root
					aria-labelledby={label}
					checked={done}
					disabled={edit === undefined || action.pending}
					onCheckedChange={(checked: boolean) =>
						void action.run(async (ctx) => edit?.setDone({ id, done: checked }, ctx))
					}
				>
					<Checkbox.Indicator />
				</Checkbox.Root>
				<div className={styles.text}>
					<span id={label}>{text}</span>
					{session === undefined ? null : (
						<a className={styles.session} href={links.href({ kind: "workspace", workspace: session })}>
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
					<IconButton
						aria-expanded={starting}
						aria-label={t("start", text)}
						density="compact"
						hierarchy="tertiary"
						onClick={() => onStart(!starting)}
					>
						<PlayArrowIcon />
					</IconButton>
				)}
				{edit === undefined ? null : (
					<IconButton
						aria-label={t("remove", text)}
						density="compact"
						disabled={action.pending}
						hierarchy="tertiary"
						onClick={() => void action.run((ctx) => edit.remove({ id }, ctx))}
					>
						<DeleteIcon />
					</IconButton>
				)}
			</div>
			<ErrorLine text={action.error} />
			{starting && edit !== undefined ? (
				<StartSession
					note={id}
					onClose={() => onStart(false)}
					onStarted={(made, ctx) => edit.setSession({ id, session: made }, ctx)}
					text={text}
					workspace={workspace}
				/>
			) : null}
		</li>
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
