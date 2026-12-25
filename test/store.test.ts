// A list the first version of the table held opens in this version, its notes whole.

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	createHost,
	defineFacet,
	epochNow,
	type Facet,
	type Host,
	method,
	obj,
	openStore,
	type PiRoamPrincipal,
	Server,
	type SessionId,
	sqliteBackend,
} from "@earendil-works/pi-roam/v1";
import { callerKey, openNodeSqliteDatabase } from "@earendil-works/pi-roam/v1/server";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { Todo, TodoKind, TodoListId } from "../contract.ts";
import { todoPlugin } from "../plugin.ts";
import { serveStore, TodoStore, TodosV1 } from "../store.ts";

const OldStore = todoPlugin.local("store", {
	version: 1,
	params: {},
	members: { put: method(obj({ list: TodoListId, todo: Todo })) },
});
const oldFacet = defineFacet((host) => {
	host.serve(OldStore, (_params, self) => {
		const rows = self.table(TodosV1);
		return {
			put: ({ list, todo }, ctx) =>
				self.tx(async (tx) => {
					tx.put(rows, { list, ...todo });
					return null;
				}, ctx),
		};
	});
});

it("reads the notes version 1 wrote, and keeps a session on one", async () => {
	const folder = await mkdtemp(join(tmpdir(), "todo-"));
	const path = join(folder, "store.db");
	const list = ids.thing("l", TodoKind);
	const todo = { id: "a", text: "old note", added: epochNow(), done: true };
	try {
		await on(path, oldFacet, async (host) => {
			await (await host.get(OldStore, {}, context)).put({ list, todo }, context);
		});
		await on(path, defineFacet(serveStore), async (host) => {
			const store = await host.get(TodoStore, {}, context);
			assert.deepEqual((await store.todos.of.page({ list }, 10, context)).items, [todo]);
			const session = "s1" as SessionId;
			await store.setSession({ list, id: "a", session }, context);
			assert.deepEqual((await store.todos.of.page({ list }, 10, context)).items, [{ ...todo, session }]);
		});
	} finally {
		await rm(folder, { recursive: true });
	}
});

async function on(path: string, facet: Facet<PiRoamPrincipal>, work: (host: Host<PiRoamPrincipal>) => Promise<void>) {
	const store = await openStore(sqliteBackend(await openNodeSqliteDatabase(path)), context);
	const host = createHost<PiRoamPrincipal>({
		address: Server(),
		principal: { kind: "server" },
		principalKey: callerKey,
		store,
		onError: (error) => assert.fail(error.kind),
	});
	try {
		await host.load([{ name: "todo", facet }], context);
		await work(host);
	} finally {
		await host.close(context);
		await store.close(context);
	}
}
