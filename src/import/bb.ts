import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import type { Store } from "../store/index.js";
import type { Catalog, ProviderModels } from "./models.js";
import type { ImportPorts } from "./run.js";
import type { Card, ThreadRow } from "./types.js";

// Where analyst threads run: a bb project, its machine and a directory there.
export type AnalystPlace = { projectId: string; hostId: string; path: string };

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

// The first `totalTokens` under a `total` object anywhere in an event row.
export const totalTokensOf = (value: unknown, depth = 0): number | null => {
	if (!value || typeof value !== "object" || depth > 6) {
		return null;
	}

	const record = value as Record<string, unknown>;
	const total = record.total as Record<string, unknown> | undefined;

	if (total && typeof total.totalTokens === "number") {
		return total.totalTokens;
	}

	for (const child of Object.values(record)) {
		const found = totalTokensOf(child, depth + 1);

		if (found !== null) {
			return found;
		}
	}

	return null;
};

const attachedThreads = (store: Store) =>
	new Set(
		store
			.listTasks()
			.flatMap((task) => store.listTaskThreads(task.id))
			.map((link) => link.threadId),
	);

// What bb says a provider can run right now (bb provider models <provider>).
export const bbCatalog =
	(bb: BbPluginApi): Catalog =>
	async (provider): Promise<ProviderModels> => {
		const listed = (await bb.sdk.providers.list()).find(
			(item) => item.id === provider,
		);

		if (!listed?.available) {
			return { available: false, loadError: null, models: [] };
		}

		const options = await bb.sdk.providers.models({ providerId: provider });

		return {
			available: true,
			loadError: options.modelLoadError
				? `${options.modelLoadError.code}${options.modelLoadError.detail ? ` (${options.modelLoadError.detail})` : ""}`
				: null,
			models: options.models.flatMap((model) => [model.id, model.model]),
		};
	};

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
			});

			return thread.id;
		},
		status: async (threadId) => (await bb.sdk.threads.get({ threadId })).status,
		tokens: async (threadId) => {
			const events = await bb.sdk.threads.events.list({
				threadId,
				types: ["thread/tokenUsage/updated"],
				order: "desc",
				limit: "1",
			});

			return totalTokensOf(events[0]);
		},
		stop: async (threadId) => {
			await bb.sdk.threads.stop({ threadId });
		},
	};
};
