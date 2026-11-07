import { isStageName, kanbanMove } from "../flow/index.js";
import { actionTarget, type FlowSpec, labelIn } from "../spec/index.js";
import { stageOf } from "../versions/index.js";
import { builtIn, kanbanRouted } from "./move-guard.js";
import { unknownStageReason } from "./move-target.js";
import type { MoveDecision } from "./types-action.js";

// The kanban candidate between two kanban stage ids, before any stage check.
const candidateOf = (from: string, target: string) =>
	isStageName(from) && isStageName(target) ? kanbanMove(from, target) : null;

// A board move under the pinned spec, in five steps (ADR 0023): (1) unknownStageReason; (2) between
// kanban ids, kanbanMove's candidate when the pinned `from` stage lists it and kanbanRouted holds; (3) the
// first builtIn=false action of `from` whose actionTarget is `target`; (4) the candidate listed but not
// routed: `not a board move`; (5) `not allowed`, with `; use <labels>` only when `from` lists actions.
export const moveEffect = (
	spec: FlowSpec,
	version: number | null,
	from: string,
	target: string,
): MoveDecision => {
	const unknown = unknownStageReason(spec, version, target);

	if (unknown !== undefined) {
		return { ok: false, message: unknown };
	}

	const actions = stageOf(spec, from)?.actions ?? [];
	const candidate = candidateOf(from, target);
	const listed = candidate !== null && actions.includes(candidate);

	if (listed && kanbanRouted(spec, from, candidate)) {
		return { ok: true, effect: candidate };
	}

	const own = actions.find(
		(effect) =>
			!builtIn(spec, from, effect) && actionTarget(spec, effect) === target,
	);

	if (own !== undefined) {
		return { ok: true, effect: own };
	}

	if (listed) {
		return {
			ok: false,
			message: `Gaffer: ${from} → ${target} is not a board move in flow version ${version ?? "built-in"}; use the task's actions`,
		};
	}

	const use = actions.map((effect) => labelIn(spec, effect)).join(" or ");

	return {
		ok: false,
		message: `Gaffer: ${from} → ${target} is not allowed${use ? `; use ${use}` : ""}`,
	};
};
