import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import type { BbPluginApi, PluginSettingsHandle } from "@get-bb/plugin-sdk";
import { createTask } from "../board/create.js";
import { triageProjects, triageTaskSources } from "../board/index.js";
import type { BoardPorts } from "../board/types.js";
import { type AnalystPlace, bbImportPorts } from "../import/bb.js";
import { DEFAULT_DAYS, DEFAULT_MODELS } from "../import/index.js";
import { type IMPORT_SETTINGS, parseModelList } from "../import/settings.js";
import {
	modeOf,
	type NOTIFY_SETTINGS,
	NotifyMode,
	type Send,
} from "../notify/index.js";
import { ThreadsMode } from "../settings/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";
import {
	type TriageDeps,
	type TriagePorts,
	triageService,
} from "../triage/index.js";

// One-click triage over bb (ADR 0041, 0063).
export const triageWiring = (
	bb: BbPluginApi,
	store: Store,
	threads: Threads,
	board: BoardPorts,
	analystDir: string,
	// The plugin settings, defined once by the caller (they also hold `notify`).
	settings: Pick<
		PluginSettingsHandle<typeof IMPORT_SETTINGS & typeof NOTIFY_SETTINGS>,
		"get"
	>,
	send: Send,
	// The Hermes half of each run (ADR 0071).
	hermes: TriageDeps["hermes"],
	hermesEnabled: TriageDeps["hermesEnabled"],
	// The Linear half (ADR 0073).
	linear: TriageDeps["linear"],
) => {
	// Analysts need no repository: they run on this machine in an empty directory of the plugin's data, filed
	// under the configured project's bb project (else the first linked, configured one).
	const place = async (): Promise<AnalystPlace> => {
		const wanted = (await settings.get()).importAnalystProject?.trim() ?? "";
		const project = store
			.listProjects()
			.find(
				(item) =>
					item.bbProjectId &&
					store.settingsConfigured(item.id) &&
					(wanted === "" || item.prefix === wanted),
			);
		const hostId = await threads.resolveHostId(null);

		if (!project?.bbProjectId || !hostId) {
			throw new Error(
				wanted
					? `Gaffer: project ${wanted} for the analysts is not found or not configured`
					: "Gaffer: no configured project to attach the analyst to",
			);
		}

		await mkdir(analystDir, { recursive: true });

		return {
			projectId: project.bbProjectId,
			hostId,
			path: analystDir,
			hidden: store.getSettings(project.id).threads === ThreadsMode.Tidy,
		};
	};

	const ports = (): TriagePorts => ({
		...bbImportPorts(bb, store, place),
		tasks: () => triageTaskSources(board),
		thread: async (threadId) => {
			const thread = await bb.sdk.threads.get({ threadId });

			return { status: thread.status, updatedAt: thread.updatedAt };
		},
		projects: () => triageProjects(board),
	});

	return triageService({
		kv: bb.storage.kv,
		store,
		ports,
		models: async () => {
			const values = await settings.get();

			return {
				cheap: parseModelList(values.importCheapModels, DEFAULT_MODELS.cheap),
				strong: parseModelList(
					values.importStrongModels,
					DEFAULT_MODELS.strong,
				),
			};
		},
		days: async () => DEFAULT_DAYS,
		createTask: async (input) => {
			const detail = await createTask(board, {
				tracker: input.tracker,
				title: input.title,
				description: input.description,
				status: "backlog",
			});
			const task = store.getTaskByKey(detail.task.key);

			if (!task) {
				throw new Error(`task ${detail.task.key} not found after create`);
			}

			return { id: task.id, key: task.key };
		},
		notify: async (message) => {
			if (modeOf((await settings.get()).notify) !== NotifyMode.Off) {
				await send(message);
			}
		},
		warn: (message) => bb.log.warn(message),
		now: () => Date.now(),
		newId: () => randomUUID().slice(0, 8),
		...(hermes ? { hermes } : {}),
		...(hermesEnabled ? { hermesEnabled } : {}),
		...(linear ? { linear } : {}),
	});
};
