import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { say } from "./say.js";
import { readSettings } from "./settings.js";
import { spawnAgent } from "./spawn.js";
import type { InvestigateParams } from "./types.js";

// A read-only thread (by prompt) that comments why the task is stuck; the stage stays.
export const investigateEffect = (
	ports: Ports,
	params: InvestigateParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { data } = run.task;
		const read = await readSettings(ports, run);

		if ("error" in read) {
			await say(ports, run, `investigate: ${read.error}`);

			return {};
		}

		const key = ports.store.getTaskById(data.taskId)?.key ?? data.taskId;
		const extra =
			`Investigate why task ${key} is stuck: ${data.reason ?? "unknown reason"}. ` +
			`Read ${data.worktreePath ?? "the repository"}. Do not change files. ` +
			`Structure the findings as a Kepner-Tregoe IS / IS NOT table: What (what fails / what works), Where (which criteria, files or system parts / which not), When (since which round or change / before that), Extent (how many criteria, how much); then the most likely cause and the cheapest test to confirm it. ` +
			`Comment findings with: bb gaffer-bb comment ${key} --body "..."`;
		const spawned = await spawnAgent(ports, run, read.settings, {
			extra,
			model: read.settings.investigateModel,
			title: `${key} · investigate`,
			service: true,
			...(params.preset === undefined ? {} : { preset: params.preset }),
		});

		if ("error" in spawned) {
			await say(ports, run, `investigate: ${spawned.error}`);
		}

		return {};
	},
});
