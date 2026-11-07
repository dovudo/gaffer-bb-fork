import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { ScriptResult } from "../script/index.js";
import { customCwd } from "./custom-cwd.js";
import { customOutcome } from "./custom-outcome.js";
import { runCustom } from "./custom-run.js";
import { customSubject } from "./custom-subject.js";
import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";
import { readSettings } from "./settings.js";
import type { CustomParams } from "./types.js";

// settings, custom cwd, custom: <subject>, note (ADR 0035). No retries, limit or group.
export const customEffect = (
	ports: Ports,
	params: CustomParams,
): Effect<BoardData> => {
	const subject = customSubject(params);
	const finish = async (run: Run, script: ScriptResult) => {
		const { body, result } = customOutcome(subject, params, script);

		await say(ports, run, body);

		return result;
	};

	return {
		run: async (run) => {
			const read = await readSettings(ports, run);

			if ("error" in read) {
				return finish(run, { started: false, error: read.error });
			}

			const found = await customCwd(ports, run, read.settings);

			if ("error" in found) {
				return finish(run, { started: false, error: found.error });
			}

			return finish(run, await runCustom(ports, run, params, found));
		},
	};
};
