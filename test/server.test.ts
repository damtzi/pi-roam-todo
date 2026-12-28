import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type SessionId, until } from "@earendil-works/pi-roam/v1";
import { type KindServer, kindServer, within } from "@earendil-works/pi-roam/v1/testing";
import { TodoKind } from "../contract.ts";
import { todoPlugin } from "../plugin.ts";
import todoServer from "../server.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let k: KindServer<typeof TodoKind>;
beforeEach(async () => {
	k = await kindServer({ name: todoPlugin.name, root: ROOT, server: todoServer }, TodoKind, context);
});
afterEach(() => k.close());

it("adds, checks off and removes notes for an Editor", async () => {
	const ann = await k.person("Ann");
	const list = await k.thingIn(k.pi);
	await k.role(k.pi, list, { kind: "person", person: ann.person }, "editor");
	await k.holding(ann, k.pi, list, async (ref, ctx) => {
		await ref.add!({ text: "first" }, ctx);
		await until(ref.todos!, (todos) => todos.length === 1, within("the note", ctx));
		const [first] = ref.todos!.value!;
		assert.ok(first !== undefined);
		assert.equal(first.text, "first");
		await ref.setDone!({ id: first.id, done: true }, ctx);
		await until(ref.todos!, (todos) => todos[0]?.done === true, within("done", ctx));
		await ref.setText!({ id: first.id, text: "first, better" }, ctx);
		await until(ref.todos!, (todos) => todos[0]?.text === "first, better", within("the edit", ctx));
		const session = "s1" as SessionId;
		await ref.setSession!({ id: first.id, session }, ctx);
		await until(ref.started!, (started) => started[0]?.session === session, within("the session", ctx));
		await ref.remove!({ id: first.id }, ctx);
		await until(ref.todos!, (todos) => todos.length === 0, within("removed", ctx));
	});
});

it("shows nothing to a Viewer", async () => {
	const bob = await k.person("Bob");
	const list = await k.thingIn(k.pi);
	await k.role(k.pi, list, { kind: "person", person: bob.person }, "viewer");
	await assert.rejects(k.granted(bob, k.pi, list), { code: "forbidden" });
});
