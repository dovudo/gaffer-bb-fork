import { mkdir } from "node:fs/promises";
import type { BbPluginApi, PluginSettingsHandle } from "@get-bb/plugin-sdk";
import { createTask } from "../board/create.js";
import { requireTaskByKey } from "../board/detail.js";
import { sayBy } from "../board/effect-run.js";
import { requireEngine } from "../board/guard.js";
import type { BoardPorts } from "../board/types.js";
import { ActionKind, checkedCall } from "../engine/index.js";
import { type AnalystPlace, bbImportPorts } from "../import/bb.js";
import {
	DEFAULT_MODELS,
	IMPORT_AUTHOR,
	type ProjectHint,
} from "../import/index.js";
import { importService } from "../import/service.js";
import { type IMPORT_SETTINGS, parseModelList } from "../import/settings.js";
import {
	CommentKind,
	LiveStatus,
	REFERENCE_PRESET,
	type Store,
} from "../store/index.js";
import type { Threads } from "../threads/index.js";

// "Разобрать незавершённое" over bb (ADR 0041).
export const importWiring = (
	bb: BbPluginApi,
	store: Store,
	threads: Threads,
	board: BoardPorts,
	analystDir: string,
	// The plugin settings, defined once by the caller (they also hold `notify`).
	settings: Pick<PluginSettingsHandle<typeof IMPORT_SETTINGS>, "get">,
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
					? `Gaffer: проект ${wanted} для аналитиков не найден или не настроен`
					: "Gaffer: нет настроенного проекта, к которому отнести аналитика",
			);
		}

		await mkdir(analystDir, { recursive: true });

		return { projectId: project.bbProjectId, hostId, path: analystDir };
	};

	const hints = (): ProjectHint[] =>
		store.listProjects().map((project) => {
			let machine = "локально";

			try {
				machine = store.getSettings(project.id).machineId ?? machine;
			} catch {
				// Unreadable settings: shown as this machine.
			}

			return {
				prefix: project.prefix,
				name: project.name,
				bbProject: project.bbProjectId ?? "-",
				machine,
			};
		});

	return importService({
		kv: bb.storage.kv,
		ports: () => bbImportPorts(bb, store, place),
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
		projects: hints,
		apply: {
			create: async (input) => {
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
			attach: (taskId, threadId, title) => {
				store.attachThread({
					taskId,
					threadId,
					presetName: REFERENCE_PRESET,
					title,
					liveStatus: LiveStatus.Idle,
				});
			},
			comment: (taskId, body) => {
				store.addComment({
					taskId,
					kind: CommentKind.System,
					authorName: IMPORT_AUTHOR,
					body,
				});
			},
			attachedTo: (threadId) => {
				const link = store.getThread(threadId);

				return link
					? (store.getTaskById(link.taskId)?.key ?? link.taskId)
					: null;
			},
		},
		// The task's own `start`, as `bb gaffer-bb action <key> start` runs it (built-in and plain kinds run).
		start: async (key) => {
			const task = requireTaskByKey(board, key);
			const result = await checkedCall(
				requireEngine(board),
				task.id,
				"start",
				async (kind, label) =>
					kind === ActionKind.NeedsComment
						? `Gaffer: ${label} needs a change request`
						: undefined,
			);

			if (!result.ok) {
				throw new Error(result.reason);
			}

			sayBy(board, task, result.label);
		},
		warn: (message) => bb.log.warn(message),
		now: () => Date.now(),
	});
};
