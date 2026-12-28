// "To do" in the coding app's sidebar, right below New, and the command that opens it from anywhere.

import { Button } from "@earendil-works/elanor-react";
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import {
	type Command,
	TaskAltIcon,
	useCommand,
	useLinks,
	useMessages,
	usePageView,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect } from "react";
import { TodoKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { todoPlugin } from "./plugin.ts";

/** To do: opens the list. */
export const OpenTodo: Command = {
	id: todoPlugin.id("open"),
	title: messages.message("todo"),
	icon: TaskAltIcon,
	// "Go to" keys: Cmd+G then a letter anywhere, G then the letter while not typing.
	keys: ["mod+g t", "g t"],
};

/** The list and its way there; `undefined` until it is known, and for who may not read it. */
function useTodoList() {
	const links = useLinks();
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	const info = pi.kind === "ready" ? pi.held.data.info : undefined;
	const workspace = info?.present === true ? info.workspace : undefined;
	const lists = useThings(workspace ?? PI_WORKSPACE, { kind: TodoKind });
	const thing = lists.kind === "ready" ? lists.rows[0]?.thing : undefined;
	if (workspace === undefined || thing === undefined) return undefined;
	return { thing, open: () => links.open({ kind: "thing", workspace, thing }) };
}

const INFO = ["info"] as const;

export function RailTodo() {
	const { t } = useMessages(messages);
	const list = useTodoList();
	const page = usePageView();
	useHiddenItem(list?.thing);
	if (list === undefined) return null;
	// An app's piece is a screen of its own over the list (the Inbox, the list's settings).
	const target = page.kind === "app" && page.piece.length === 0 ? page.target : undefined;
	return (
		<Button
			aria-pressed={target?.kind === "thing" && target.thing === list.thing}
			data-todo-open=""
			hierarchy="tertiary"
			iconStart={<TaskAltIcon />}
			onClick={list.open}
		>
			{t("todo")}
		</Button>
	);
}

/**
 * Hides the list's other row while this one shows: Pi lists every thing with a view of its own among its place's, by a
 * mark holding its id (`data-coding-item`). A sheet of the page's own, as its CSP refuses an inline style element.
 */
function useHiddenItem(thing: string | undefined) {
	useEffect(() => {
		if (thing === undefined) return;
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(`[data-coding-item="${CSS.escape(thing)}"] { display: none; }`);
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [thing]);
}

/** The command's handler, for the page's life. */
export function TodoCommandHold() {
	useCommand(OpenTodo, useTodoList()?.open);
	return null;
}
