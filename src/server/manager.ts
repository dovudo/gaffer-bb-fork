import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { managerSnapshot } from "../board/index.js";
import type { BoardPorts } from "../board/types.js";
import { createManager, placeOf } from "../manager/index.js";
import { executionOf } from "../threads/execution.js";
import type { Threads } from "../threads/index.js";

const personalOf = async (bb: BbPluginApi) => {
	const projects = await bb.sdk.projects.list({ includePersonal: true });
	const personal = projects.find((item) => item.kind === "personal");

	if (!personal) {
		throw new Error("bb has no Personal project to run the manager in");
	}

	return personal.id;
};

// The manager's thread through bb (ADR 0081): where it runs (the managerWorkdir setting, else the plugin's own
// install source, in the bb project that holds it or in Personal), and the visible thread itself.
export const managerWiring = (
	bb: BbPluginApi,
	threads: Threads,
	ports: () => BoardPorts,
	workdirSetting: () => Promise<string>,
	warn: (message: string) => void,
) =>
	createManager({
		kv: bb.storage.kv,
		threads,
		spawn: async (input) => {
			const thread = await bb.sdk.threads.spawn({
				projectId: input.projectId,
				environment: input.environmentId
					? { type: "reuse", environmentId: input.environmentId }
					: {
							type: "host",
							hostId: input.hostId,
							workspace:
								input.workdir === null
									? { type: "personal" }
									: { type: "unmanaged", path: input.workdir },
						},
				...executionOf(input.preset),
				title: input.title,
				prompt: input.prompt,
			});

			return thread.id;
		},
		place: async () => {
			const [setting, installed, projects, environments] = await Promise.all([
				workdirSetting(),
				bb.sdk.plugins.list(),
				bb.sdk.projects.list({ includePersonal: true }),
				bb.sdk.environments.list().catch(() => []),
			]);

			return placeOf({
				setting,
				source: installed.plugins.find((item) => item.id === bb.pluginId)
					?.source,
				projects,
				environments,
			});
		},
		personal: () => personalOf(bb),
		snapshot: () => managerSnapshot(ports()),
		warn,
	});
