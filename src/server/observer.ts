import type { createSweep } from "../autonomy/index.js";
import type { Briefer } from "../briefer/index.js";
import type { DigestService } from "../digest/index.js";
import type { Observer } from "../engine/index.js";
import { StageName } from "../flow/index.js";
import type { Notifier } from "../notify/index.js";
import type { RuleApplier } from "../rules/index.js";
import type { Tidy } from "../tidy/index.js";
import type { Watchdog } from "../watchdog/index.js";

type Deps = {
	notifier: Notifier;
	sweep: ReturnType<typeof createSweep>;
	// Absent writes no owner briefs (ADR 0069).
	briefer?: Briefer;
	// Tasks the briefer leaves alone: a mirrored Hermes card has its card already (ADR 0071).
	unbriefed?: (taskId: string) => boolean;
	// Absent archives no threads (ADR 0072).
	tidy?: Tidy;
	// Absent sends no daily digest (ADR 0074).
	digest?: Pick<DigestService, "pass">;
	// Absent decides no stop by an owner rule (ADR 0077).
	rules?: Pick<RuleApplier, "pass">;
	// Absent watches no running task for a hang (ADR 0086).
	watchdog?: Pick<Watchdog, "task" | "pass">;
	warn: (message: string) => void;
};

// What the plugin does around the projection pass (ADR 0045): announce tasks that wait for a person, look
// for builder threads that wait for an answer, brief the owner on each new stop (ADR 0069), and decide a stop
// by an owner rule the brief named (ADR 0077). Both follow the roles of the stage under the task's own
// pin, so a flow with other stage names (ops: working, check) gets the same care. Each part fails on its own, never the pass.
export const pluginObserver = ({
	notifier,
	sweep,
	briefer,
	unbriefed,
	tidy,
	digest,
	rules,
	watchdog,
	warn,
}: Deps): Observer => ({
	task: (task, core, roles, quiet, held) => {
		notifier.task({
			taskId: task.id,
			key: task.key,
			title: task.title,
			stage: core.stageName,
			counter: core.counter,
			attention: roles.attention,
			reason: core.data.reason ?? null,
			selfHealing: held ?? quiet,
		});

		if (!unbriefed?.(task.id)) {
			briefer?.task({
				taskId: task.id,
				counter: core.counter,
				attention: roles.attention,
				quiet,
				busy: Boolean(core.effectName),
				stage: core.stageName,
				reason: core.data.reason ?? null,
			});
		}

		tidy?.task({
			taskId: task.id,
			projectId: task.projectId,
			closed:
				core.stageName === StageName.Done ||
				core.stageName === StageName.Canceled,
			builderThreadId: core.data.threadId ?? null,
		});

		if (roles.builder && core.data.threadId) {
			sweep.building(core.data.threadId);
		}

		watchdog?.task({ task, core });
	},
	pass: async () => {
		for (const [name, run] of [
			["notify", notifier.pass],
			["sweep", sweep.pass],
			["briefer", briefer?.pass ?? (async () => {})],
			["rules", rules?.pass ?? (async () => {})],
			["tidy", tidy?.pass ?? (async () => {})],
			["digest", digest?.pass ?? (async () => {})],
			["watchdog", watchdog?.pass ?? (async () => {})],
		] as const) {
			try {
				await run();
			} catch (error) {
				warn(`${name}: ${String(error)}`);
			}
		}
	},
});
