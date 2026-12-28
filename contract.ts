// The to-do list: one at Global, made with the plugin. People at Editor read and change it; agents and guests don't.

import {
	arr,
	bool,
	EpochMs,
	editor,
	type IdOf,
	method,
	nul,
	obj,
	SessionId,
	type Static,
	str,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { todoPlugin } from "./plugin.ts";

/** The most notes the list holds. */
export const TODOS_MAX = 2000;

/** One note: its text, when it was added (its day decides its group) and whether it is done. */
export const TodoFields = { id: str(), text: str(), added: EpochMs, done: bool() } as const;
export const Todo = obj(TodoFields);
export type Todo = Static<typeof Todo>;

export const TodoView = todoPlugin.view("list");

/** Version 1, as first shipped: the history version 2 builds on. */
const TodoKindV1 = todoPlugin.thing("list", {
	version: 1,
	seed: { name: "To do", input: {} },
	input: obj({}),
	/** The newest first. */
	state: { todos: arr(Todo) },
	methods: {
		add: method(obj({ text: str({ min: 1, max: 1000 }) })),
		setDone: method(obj({ id: str(), done: bool() })),
		remove: method(obj({ id: str() })),
	},
	ticks: {
		read: { label: messages.message("tickRead"), for: "people", gives: ["todos"], atLeast: editor },
		edit: {
			label: messages.message("tickEdit"),
			for: "people",
			gives: ["read", "add", "setDone", "remove"],
			atLeast: editor,
		},
	},
});

/** The session a note was last started in. */
export const Started = obj({ id: str(), session: SessionId });

/** Version 2: the session each note was started in. */
const TodoKindV2 = TodoKindV1.evolve((e) =>
	e
		.addState("started", arr(Started))
		.addMethod("setSession", Started, nul())
		.changeTick("read", { gives: ["todos", "started"] })
		.changeTick("edit", { gives: ["read", "add", "setDone", "remove", "setSession"] }),
);

/** Version 3: a note's text can change. */
export const TodoKind = TodoKindV2.evolve((e) =>
	e
		.addMethod("setText", obj({ id: str(), text: str({ min: 1, max: 1000 }) }), nul())
		.changeTick("edit", { gives: ["read", "add", "setDone", "remove", "setSession", "setText"] }),
);

export type TodoListId = IdOf<typeof TodoKind>;
export const TodoListId = str<TodoListId>();
