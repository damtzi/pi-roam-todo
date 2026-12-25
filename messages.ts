// The plugin's texts people read.

import { todoPlugin } from "./plugin.ts";

export const messages = todoPlugin.messages({
	en: {
		todo: "To do",
		tickRead: "Read",
		tickEdit: "Edit",
		placeholder: "What do you want to work on?",
		add: "Add",
		today: "Today",
		yesterday: "Yesterday",
		earlier: "Earlier",
		nothingToday: "Nothing noted today.",
		remove: (text: string) => `Delete “${text}”`,
		start: (text: string) => `Start a session: “${text}”`,
		openSession: "Open session",
		startTitle: "Start a session",
		workOn: "Work on",
		noProject: "No project",
		choosePlace: "Where should it work?",
		projects: "Projects",
		cancel: "Cancel",
		sessionName: "New session",
		chooseModelFirst: "Choose a model first.",
		notReady: "Still loading. Try again in a moment.",
		tooMany: "The list is full. Delete some notes first.",
	},
});
