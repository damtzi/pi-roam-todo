// What can be done in the list, each once: its key, its entry in Cmd+K, its button's tooltip (list-actions.tsx).

import {
	AddIcon,
	ArrowDownwardIcon,
	ArrowUpwardIcon,
	CheckIcon,
	type Command,
	DeleteIcon,
	EditIcon,
	ForumIcon,
	UndoIcon,
} from "@earendil-works/pi-roam/v1/web";
import { messages } from "./messages.ts";
import { todoPlugin } from "./plugin.ts";

export const ACTIONS = {
	new: { id: todoPlugin.id("new"), title: messages.message("newNote"), icon: AddIcon, keys: ["n"] },
	toggle: { id: todoPlugin.id("toggle"), title: messages.message("toggleNote"), icon: CheckIcon, keys: ["x"] },
	start: { id: todoPlugin.id("start"), title: messages.message("startNote"), icon: ForumIcon, keys: ["s"] },
	edit: { id: todoPlugin.id("edit"), title: messages.message("editNote"), icon: EditIcon, keys: ["e"] },
	delete: {
		id: todoPlugin.id("delete"),
		title: messages.message("deleteNote"),
		icon: DeleteIcon,
		keys: ["backspace", "delete"],
	},
	undo: { id: todoPlugin.id("undo"), title: messages.message("undoDelete"), icon: UndoIcon, keys: ["mod+z"] },
	next: {
		id: todoPlugin.id("next"),
		title: messages.message("nextNote"),
		icon: ArrowDownwardIcon,
		keys: ["j", "down"],
		priority: -1,
		repeats: true,
	},
	previous: {
		id: todoPlugin.id("previous"),
		title: messages.message("previousNote"),
		icon: ArrowUpwardIcon,
		keys: ["k", "up"],
		priority: -1,
		repeats: true,
	},
} as const satisfies Record<string, Command>;
