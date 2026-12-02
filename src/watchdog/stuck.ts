import type { Engine } from "../engine/index.js";
import { runningStage } from "../queue/index.js";
import { WatchdogMode } from "../settings/index.js";
import { KANBAN_SPEC, rolesOf } from "../spec/index.js";
import type { Stuck } from "./nudge.js";
import { signOf } from "./sign.js";
import type { WatchdogConfig, WatchdogDeps, Watched } from "./types.js";

// Settings that cannot be read leave the watchdog on, as the default is.
const watchOff = (store: WatchdogDeps["store"], projectId: string) => {
	try {
		return store.getSettings(projectId).watchdog === WatchdogMode.Off;
	} catch {
		return false;
	}
};

// What the watchdog knows of one task at a check.
export type Seen = Watched & {
	// When the task entered its stage (the open stage visit, ADR 0061); null when none is recorded.
	visitAt: number | null;
	// When the watchdog last saw the core's counter move, in this plugin start.
	movedAt: number | null;
};

// A task is stuck when it stands in a stage where the machine works (ADR 0059: not a person's stage, not a
// timed wait, not a stage before or after work), no question of it is on its way, its project watches, and
// its last sign of life (entering the stage, a move, the watchdog's own nudge in this visit, the builder
// thread's newest event) is older than `afterMs`. Null otherwise.
export const stuckOf = async (
	deps: WatchdogDeps,
	engine: Engine,
	seen: Seen,
	config: WatchdogConfig,
): Promise<Stuck | null> => {
	const { task, core } = seen;
	const pinned = engine.versions.pinned.ofTask(core);
	const spec = pinned.ok ? pinned.spec : KANBAN_SPEC;

	if (
		seen.visitAt === null ||
		!runningStage(spec, core.stageName) ||
		core.data.question ||
		watchOff(deps.store, task.projectId)
	) {
		return null;
	}

	const sign = await signOf(
		deps.threads,
		core,
		rolesOf(spec, core.stageName).builder,
	);
	const mark = markOf(seen);
	const last = Math.max(
		seen.visitAt,
		seen.movedAt ?? 0,
		mark?.at ?? 0,
		sign?.eventAt ?? 0,
	);
	const silentMs = deps.now() - last;

	return sign && silentMs >= config.afterMs
		? { task, core, sign, silentMs, afterMs: config.afterMs }
		: null;
};

// The nudge of this stage visit, if the watchdog gave one.
export const markOf = ({ core }: Watched) =>
	core.data.stuckNudge?.visit === core.enteredAt ? core.data.stuckNudge : null;
