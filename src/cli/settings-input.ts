import type { PluginCliOptionValues } from "@get-bb/plugin-sdk";
import { fail } from "./errors.js";
import type { settingsFields } from "./settings-options.js";

// `name=run`, split at the first `=`; an empty name or run is left to zod.
const verifyOf = (value: string) => {
	const separator = value.indexOf("=");

	return separator < 0
		? fail(`--verify ${value}: use name=run`, "invalid_value")
		: { name: value.slice(0, separator), run: value.slice(separator + 1) };
};

// The SDK resolves an absent repeatable `--verify` to `[]`, so only `--clear-verify`
// empties the list; given values replace it.
const verifyPatch = (values: string[], clear: boolean) => {
	if (clear) {
		return [];
	}

	return values.length > 0 ? values.map(verifyOf) : undefined;
};

// The settings patch from the given options; options that were not given are left
// out. `--clear-*` stores null. The store validates the patch.
// `runbookFile` is the text of `--runbook-file`, read by the caller (it is on the invoking machine).
export const settingsPatchOf = (
	options: PluginCliOptionValues<typeof settingsFields>,
	runbookFile?: string,
) => {
	const fields = {
		base: options.base,
		verify: verifyPatch(options.verify, options["clear-verify"]),
		install: options["clear-install"] ? null : options.install,
		maxAttempts: options["max-attempts"],
		pushAttempts: options["push-attempts"],
		worktreeRoot: options["worktree-root"],
		repoPath: options["clear-repo-path"] ? null : options["repo-path"],
		machineId: options["clear-machine"] ? null : options.machine,
		presetName: options["clear-preset"] ? null : options.preset,
		investigateModel: options["investigate-model"],
		delivery: options.delivery,
		remote: options.remote,
		autoApprove: options["auto-approve"],
		goalDelivery: options["goal-delivery"],
		prMergeMethod: options["pr-merge-method"],
		tokenBudget: options["clear-token-budget"] ? null : options["token-budget"],
		goalTokenBudget: options["clear-goal-token-budget"]
			? null
			: options["goal-token-budget"],
		autonomy: options.autonomy,
		roundTokenLimit: options["round-token-limit"],
		runbook: options["clear-runbook"] ? null : (runbookFile ?? options.runbook),
		maxWaitHours: options["max-wait-hours"],
		maxRunning: options["max-running"],
		humanCheck: options["human-check"],
		threads: options.threads,
		watchdog: options.watchdog,
	};

	return Object.fromEntries(
		Object.entries(fields).filter(([, value]) => value !== undefined),
	);
};
