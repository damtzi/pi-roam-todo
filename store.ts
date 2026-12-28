// The notes, one row each, and every write. Server only; the things layer admits who calls.

import {
	bool,
	EpochMs,
	epochNow,
	epochPlus,
	eq,
	evolveTable,
	type FacetHost,
	invalid,
	method,
	obj,
	opt,
	type PiRoamPrincipal,
	queries,
	query,
	SessionId,
	str,
} from "@earendil-works/pi-roam/v1";
import { TODOS_MAX, TodoFields, TodoListId } from "./contract.ts";
import { messages } from "./messages.ts";
import { todoPlugin } from "./plugin.ts";

/** Version 1, as first shipped. */
export const TodosV1 = todoPlugin.table("todos", {
	version: 1,
	columns: { list: TodoListId, id: str(), text: str(), added: EpochMs, done: bool() },
	key: ["list", "id"],
	indexes: { by_added: ["list", "added"] },
});

/** Version 2: the session a note was last started in. */
const Todos = evolveTable(TodosV1, (t) => t.add("session", opt(str<SessionId>())));

/** A note as the store answers it. */
const StoredTodo = obj({ ...TodoFields, session: opt(SessionId) });

export const TodoStore = todoPlugin.local("store", {
	// 2: the notes' sessions. 3: their text can change.
	version: 3,
	params: {},
	members: {
		/** A list's notes, the newest first. */
		todos: queries(StoredTodo, { of: obj({ list: TodoListId }) }),
		add: method(obj({ list: TodoListId, text: str() })),
		setDone: method(obj({ list: TodoListId, id: str(), done: bool() })),
		setText: method(obj({ list: TodoListId, id: str(), text: str() })),
		setSession: method(obj({ list: TodoListId, id: str(), session: SessionId })),
		remove: method(obj({ list: TodoListId, id: str() })),
		clear: method(obj({ list: TodoListId })),
	},
});

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(TodoStore, (_params, self) => {
		const todos = self.table(Todos);
		const of = ({ list }: { list: TodoListId }) =>
			query(Todos)
				.where((row) => eq(row.list, list))
				.orderBy((row) => row.added, "desc");
		return {
			todos: self.queries(
				todos,
				{
					map: ({ id, text, added, done, session }) => ({
						id,
						text,
						added,
						done,
						...(session === undefined ? {} : { session }),
					}),
					reads: ["id", "text", "added", "done", "session"],
				},
				{ of },
			),
			add: ({ list, text }, ctx) =>
				self.tx(async (tx) => {
					let count = 0;
					let newest: EpochMs | undefined;
					for await (const row of tx.rows(todos, of({ list }))) {
						newest ??= row.added;
						count++;
					}
					if (count >= TODOS_MAX)
						throw invalid("args", "todo: the list is full", { message: messages.message("tooMany") });
					// Two notes in one millisecond keep their order.
					const now = epochNow();
					const added = newest !== undefined && newest >= now ? epochPlus(newest, 1) : now;
					tx.put(todos, { list, id: crypto.randomUUID(), text, added, done: false });
					return null;
				}, ctx),
			setDone: ({ list, id, done }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(todos, { list, id });
					if (row !== undefined) tx.put(todos, { ...row, done });
					return null;
				}, ctx),
			setText: ({ list, id, text }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(todos, { list, id });
					if (row !== undefined) tx.put(todos, { ...row, text });
					return null;
				}, ctx),
			setSession: ({ list, id, session }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(todos, { list, id });
					if (row !== undefined) tx.put(todos, { ...row, session });
					return null;
				}, ctx),
			remove: ({ list, id }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(todos, { list, id });
					return null;
				}, ctx),
			clear: ({ list }, ctx) =>
				self.tx(async (tx) => {
					const ids: string[] = [];
					for await (const { id } of tx.rows(todos, of({ list }))) ids.push(id);
					for (const id of ids) tx.delete(todos, { list, id });
					return null;
				}, ctx),
		};
	});
}
