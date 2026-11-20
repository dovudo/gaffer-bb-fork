import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import type { Store } from "../store/index.js";
import { bbCatalog } from "../threads/catalog.js";
import { bbThreadTokens } from "../threads/tokens.js";
import type { ImportPorts } from "./run.js";
import type { Card, ThreadRow } from "./types.js";

// Where analyst threads run: a bb project, its machine and a directory there; `hidden`: the threads start hidden
// in bb (the project's `threads` setting is tidy, ADR 0072).
export type AnalystPlace = {
	projectId: string;
	hostId: string;
	path: string;
	hidden: boolean;
};

const PAGE = 200;
const KANBAN = "kanban";

const kanbanBoard = z.object({
	cards: z.array(
		z.object({
			threadId: z.string(),
			column: z.string(),
			note: z.string().nullable(),
		}),
	),
	columns: z.array(z.object({ key: z.string(), name: z.string() })),
});

const attachedThreads = (store: Store) =>
	new Set(
		store
			.listTasks()
			.flatMap((task) => store.listTaskThreads(task.id))
			.map((link) => link.threadId),
	);

// The catalog lives in threads/catalog.ts (shared with the AI review and the planner).
export { bbCatalog };

// bb's side of the import, read only except for the analyst threads it spawns.
export const bbImportPorts = (
	bb: BbPluginApi,
	store: Store,
	place: () => Promise<AnalystPlace>,
): ImportPorts => {
	// One kanban read per bb project per port set (a scan).
	const boards = new Map<string, Promise<Map<string, Card>>>();
	const boardOf = (projectId: string) => {
		const known = boards.get(projectId);

		if (known) {
			return known;
		}

		const read = bb.sdk.plugins
			.callRpc({
				pluginId: KANBAN,
				method: "board_get",
				input: { projectId },
				outputSchema: kanbanBoard,
			})
			.then((board) => {
				const names = new Map(
					board.columns.map((column) => [column.key, column.name]),
				);

				return new Map(
					board.cards.map((card) => [
						card.threadId,
						{ column: names.get(card.column) ?? card.column, note: card.note },
					]),
				);
			})
			.catch(() => new Map<string, Card>());

		boards.set(projectId, read);

		return read;
	};

	return {
		now: () => Date.now(),
		sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
		listThreads: async () => {
			const rows: ThreadRow[] = [];

			for (let offset = 0; ; offset += PAGE) {
				const page = await bb.sdk.threads.list({ limit: PAGE, offset });

				rows.push(
					...page.map(
						(thread): ThreadRow => ({
							id: thread.id,
							projectId: thread.projectId,
							title: thread.title,
							titleFallback: thread.titleFallback,
							status: thread.status,
							parentThreadId: thread.parentThreadId,
							originPluginId: thread.originPluginId,
							visibility: thread.visibility,
							archivedAt: thread.archivedAt,
							deletedAt: thread.deletedAt,
							updatedAt: thread.updatedAt,
						}),
					),
				);

				if (page.length < PAGE) {
					return rows;
				}
			}
		},
		projectName: async (projectId) =>
			(await bb.sdk.projects.get({ projectId })).name,
		card: async (projectId, threadId) =>
			(await boardOf(projectId)).get(threadId) ?? null,
		output: async (threadId) =>
			(await bb.sdk.threads.output({ threadId })).output,
		attached: () => attachedThreads(store),
		catalog: bbCatalog(bb),
		spawn: async ({ model, title, prompt }) => {
			const where = await place();
			const thread = await bb.sdk.threads.spawn({
				projectId: where.projectId,
				environment: {
					type: "host",
					hostId: where.hostId,
					workspace: { type: "unmanaged", path: where.path },
				},
				providerId: model.provider,
				model: model.model,
				reasoningLevel: "medium",
				permissionMode: "auto",
				title,
				prompt,
				...(where.hidden ? { visibility: "hidden" } : {}),
			});

			return thread.id;
		},
		status: async (threadId) => (await bb.sdk.threads.get({ threadId })).status,
		tokens: bbThreadTokens(bb),
		stop: async (threadId) => {
			await bb.sdk.threads.stop({ threadId });
		},
	};
};
