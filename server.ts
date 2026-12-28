// The to-do list on the server: its store and the thing showing it.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { TODOS_MAX, TodoKind } from "./contract.ts";
import { serveStore, TodoStore } from "./store.ts";

export default defineFacet((host) => {
	serveStore(host);
	thingServer(host, TodoKind, {
		implement: ({ thing, self }) => {
			const store = self.get(TodoStore, {});
			const rows = () => self.liveQuery(store.todos.of, { list: thing }, { first: TODOS_MAX });
			return {
				todos: () =>
					self.derive([rows()], ([page]) =>
						page.rows.map(({ id, text, added, done }) => ({ id, text, added, done })),
					),
				started: () =>
					self.derive([rows()], ([page]) =>
						page.rows.flatMap(({ id, session }) => (session === undefined ? [] : [{ id, session }])),
					),
				add: ({ text }, ctx) => store.add({ list: thing, text }, ctx),
				setDone: ({ id, done }, ctx) => store.setDone({ list: thing, id, done }, ctx),
				setText: ({ id, text }, ctx) => store.setText({ list: thing, id, text }, ctx),
				setSession: ({ id, session }, ctx) => store.setSession({ list: thing, id, session }, ctx),
				remove: ({ id }, ctx) => store.remove({ list: thing, id }, ctx),
			};
		},
		deleted: async (thing, ctx) => {
			await (await ctx.get(TodoStore, {})).clear({ list: thing }, ctx);
		},
	});
});
