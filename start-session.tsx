// A note's "Start a session": Pi's composer holding the note's text, where the session works and its model. Sending
// makes the session as the coding app's New does and opens it. Its draft is the note's own, so New's is left alone.

import { Button } from "@earendil-works/elanor-react";
import {
	type Context,
	reportError,
	type SessionId,
	sessionOf,
	str,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import { type SendPart, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	CheckIcon,
	ErrorLine,
	KeyboardArrowDownIcon,
	plugin,
	useLinks,
	useMessages,
	usePageSlot,
	useRolePlaces,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import {
	CommandGroup,
	CommandItem,
	useCommandMenuQuery,
	useOpenCommandMenu,
} from "@earendil-works/pi-roam/v1/web/commands";
import { firstOffered, ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { Composer, type ComposerHandle, type HandOver, type SendHow } from "@earendil-works/pi-roam/v1/web/transcript";
import { useCallback, useMemo, useRef, useState } from "react";
import { messages } from "./messages.ts";
import styles from "./todo.module.css";

/** Where the last session was started from a note, on this device (`""`: nowhere yet). */
const LastPlace = plugin("damitzi.todo").pageSlot("last-place", {
	initial: "",
	stored: { version: 1, schema: str() },
});

const MAKES_SESSION = { makes: SessionWorkspace } as const;
const NO_READ = [] as const;
/** All of the composer's parts but those below it, which are the start screen's (Show me around). */
const SLOTS = ["controls", "footer", "suggestions", "attach"] as const;

export function StartSession({
	note,
	text,
	workspace,
	onClose,
	onStarted,
}: {
	/** The note's id: its draft is kept under it. */
	readonly note: string;
	readonly text: string;
	/** Where the list lives: Global. */
	readonly workspace: WorkspaceId;
	readonly onClose: () => void;
	readonly onStarted: (session: SessionId, ctx: Context) => Promise<unknown>;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const places = usePlaces(workspace);
	const [last, setLast] = usePageSlot(LastPlace);
	// The last place while it is still there, else no project.
	const where = places.find((place) => place.workspace === last)?.workspace ?? workspace;
	const held = useWorkspace(where, NO_READ);
	const make = held.kind === "ready" ? held.held.can.make : undefined;
	const nearest = useNearestDefaults(where);
	const defaults = nearest.kind === "ready" ? nearest.defaults : undefined;
	const offered = useSessionModels(where, "new");
	const models = offered.kind === "ready" ? offered.rows : undefined;
	const [picked, setPicked] = useState<ModelChoice>();
	const model = picked ?? defaults?.model ?? firstOffered(models);
	const refusal =
		held.kind === "failed"
			? held.error
			: nearest.kind === "failed"
				? nearest.error
				: offered.kind === "failed"
					? offered.error
					: offered.kind === "unavailable"
						? offered.why
						: undefined;

	const send = async (_parts: readonly SendPart[], _how: SendHow, context: Context, handOver?: HandOver) => {
		if (refusal !== undefined) throw new Error(refusal);
		if (make === undefined || nearest.kind !== "ready" || models === undefined) throw new Error(t("notReady"));
		if (model === null || model === undefined) throw new Error(t("chooseModelFirst"));
		const made = await make.makeWorkspace(
			{
				kind: SessionWorkspace.name,
				name: t("sessionName"),
				input: {
					model,
					// Private where the defaults say so; else left out, for the server to decide, as Pi's New does.
					...(defaults?.shared === false ? { shared: false } : {}),
					nameFromFirstMessage: true,
				},
			},
			context,
		);
		const session = sessionOf(made.workspace);
		handOver?.(session);
		// The session is on its way: a link that couldn't be kept is no reason to stop it.
		await onStarted(session, context).catch((error: unknown) =>
			reportError("todo: the note's session wasn't kept", error, context),
		);
		links.open({ kind: "workspace", workspace: session });
	};

	// The note's text, put in once: the handle may come again.
	const filled = useRef(false);
	const fill = useCallback(
		(composer: ComposerHandle | null) => {
			if (composer === null || filled.current) return;
			filled.current = true;
			composer.fill(text);
		},
		[text],
	);
	const writes = useMemo(() => ({ workspace: where }), [where]);
	const footer = useMemo(
		() => (
			<ModelPicker
				addProvidersAt={where}
				models={models}
				onChange={setPicked}
				value={model ?? null}
				variant="ghost"
			/>
		),
		[where, models, model],
	);
	return (
		<section
			aria-label={t("startTitle")}
			className={styles.start}
			data-todo-start=""
			onKeyDown={(event) => {
				// One the composer took (an open suggestion list) is its own.
				if (event.key !== "Escape" || event.defaultPrevented) return;
				event.preventDefault();
				onClose();
			}}
		>
			<div className={styles.startHead}>
				<span>{t("workOn")}</span>
				<PlaceButton onPick={setLast} places={places} value={where} />
				<Button density="compact" hierarchy="tertiary" onClick={onClose}>
					{t("cancel")}
				</Button>
			</div>
			<ErrorLine text={refusal} />
			<Composer draft={`damitzi.todo/${note}`} footer={footer} ref={fill} send={send} slots={SLOTS} where={writes} />
		</section>
	);
}

/** One place a session can be made in, by its name and those above it. */
type Place = { readonly workspace: WorkspaceId; readonly name: string };

/** Global ("No project") first, then the others by name. */
function usePlaces(root: WorkspaceId): readonly Place[] {
	const { t } = useMessages(messages);
	const listed = useRolePlaces(root, MAKES_SESSION);
	const none = t("noProject");
	return useMemo(() => {
		const rows = listed.kind === "ready" ? listed.rows : [];
		const below = rows
			.filter(({ workspace }) => workspace !== root)
			.map(({ workspace, path }) => ({
				workspace,
				name: path
					.filter((step) => step.workspace !== root)
					.map(({ name }) => name)
					.join(" › "),
			}))
			.sort((a, b) => a.name.localeCompare(b.name));
		return [{ workspace: root, name: none }, ...below];
	}, [listed, root, none]);
}

/** The chosen place; a press lists the others in the command menu, as New's picker does. */
function PlaceButton({
	places,
	value,
	onPick,
}: {
	readonly places: readonly Place[];
	readonly value: WorkspaceId;
	readonly onPick: (place: WorkspaceId) => void;
}) {
	const { t } = useMessages(messages);
	const open = useOpenCommandMenu();
	const name = places.find((place) => place.workspace === value)?.name ?? t("noProject");
	return (
		<Button
			density="compact"
			disabled={open === undefined}
			hierarchy="tertiary"
			iconEnd={<KeyboardArrowDownIcon />}
			onClick={() =>
				open?.({ title: t("choosePlace"), page: <PlacePage onPick={onPick} places={places} value={value} /> })
			}
		>
			{name}
		</Button>
	);
}

function PlacePage({
	places,
	value,
	onPick,
}: {
	readonly places: readonly Place[];
	readonly value: WorkspaceId;
	readonly onPick: (place: WorkspaceId) => void;
}) {
	const query = useCommandMenuQuery();
	return (
		<CommandGroup title={messages.message("projects")}>
			{places
				.filter(({ name }) => rankLabel(query, name) > 0)
				.map(({ workspace, name }) => (
					<CommandItem
						icon={workspace === value ? CheckIcon : undefined}
						key={workspace}
						onPick={() => onPick(workspace)}
						title={name}
					/>
				))}
		</CommandGroup>
	);
}
