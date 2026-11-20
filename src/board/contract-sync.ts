import { z } from "zod";
import { identifier } from "./inputs.js";
import { decidedView, inboxView } from "./schema-sync.js";

const identifiers = z.array(identifier).min(1).max(200);
// The project to put the tasks in; null: each issue's team's project (the setting).
const projectId = identifier.nullable();

// Sync boards (ADR 0073): the Inbox of suggestions from Linear and the owner's decisions on them.
export const syncContract = {
	inbox: { input: z.object({}).strict(), output: inboxView },
	// «Синхронизировать»: one sync with Linear now; returns when it is done.
	inboxSync: { input: z.object({}).strict(), output: inboxView },
	// «В бэклог» for one or several suggestions.
	inboxAccept: {
		input: z.object({ identifiers, projectId }).strict(),
		output: decidedView,
	},
	// «Взять все начатые»: every suggestion whose issue is in a started state.
	inboxAcceptStarted: {
		input: z.object({ projectId }).strict(),
		output: decidedView,
	},
	// «Не нужно»: never offered again.
	inboxDismiss: {
		input: z.object({ identifiers }).strict(),
		output: decidedView,
	},
};
