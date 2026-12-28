// The page side: the list's view, its row in the coding app's sidebar and its command.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { command, pageHold, TaskAltIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { useEffect } from "react";
import { TodoKind, TodoView } from "./contract.ts";
import { followInput } from "./list-actions.tsx";
import { messages } from "./messages.ts";
import { todoPlugin } from "./plugin.ts";
import { OpenTodo, RailTodo, TodoCommandHold } from "./rail-todo.tsx";
import { ACTIONS } from "./todo-actions.ts";
import { TODO_READ, TodoScreen } from "./todo-view.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, TodoKind, {
		title: messages.message("todo"),
		icon: TaskAltIcon,
		views: [{ id: TodoView, title: messages.message("todo"), area: "main", component: TodoScreen, read: TODO_READ }],
	});
	// Below New; damitzi.sidebar-tweaks puts Inbox at 1, Pi has Search at 2.
	self.contribute(CodingRailSections, [
		{ slot: "header", part: todoPlugin.id("rail"), order: 0, component: RailTodo },
	]);
	command(self, OpenTodo);
	for (const each of Object.values(ACTIONS)) command(self, each);
	pageHold(self, InputHold);
	pageHold(self, TodoCommandHold);
	self.contribute(Translations, messages.translations);
});

/** Which of pointer and keyboard acted last, for the page's life. */
function InputHold() {
	useEffect(() => followInput(), []);
	return null;
}
