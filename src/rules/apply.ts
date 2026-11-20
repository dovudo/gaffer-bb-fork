import { type Brief, brief } from "../briefer/index.js";
import {
	BriefState,
	CommentKind,
	RuleOutcomeKind,
	ruleOutcomeOf,
	ruleOutcomeText,
	type Store,
	type TaskBrief,
} from "../store/index.js";
import { ruleComment } from "../ui/index.js";
import { decide } from "./decide.js";
import { type RulePort, Verdict } from "./types.js";

export type RuleApplierDeps = {
	store: Pick<
		Store,
		| "listBriefs"
		| "setRuleOutcome"
		| "getRule"
		| "lastRuleUse"
		| "recordRuleUse"
		| "addComment"
	>;
	port: RulePort;
	now: () => number;
	changed: () => void;
	warn: (message: string) => void;
};

const AFTER_ALL: Record<Exclude<Verdict, Verdict.Apply>, RuleOutcomeKind> = {
	[Verdict.Hard]: RuleOutcomeKind.Hard,
	[Verdict.Loop]: RuleOutcomeKind.Loop,
	[Verdict.Off]: RuleOutcomeKind.Off,
};

const parsed = (body: string | null): Brief | null => {
	try {
		const read = brief.safeParse(JSON.parse(body ?? "null"));

		return read.success ? read.data : null;
	} catch {
		return null;
	}
};

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// One ready brief that names a pending rule: decided in code (decide.ts); when Gaffer may act, the option runs
// as the owner's «Ответить» would, the decision is counted on the rule and said in one system comment.
const applyOne = async (deps: RuleApplierDeps, row: TaskBrief) => {
	const outcome = ruleOutcomeOf(row.ruleOutcome);
	const body = parsed(row.body);
	const stop = await deps.port.stop(row.taskId);

	if (
		!outcome ||
		!body?.appliedRule ||
		!stop ||
		stop.counter !== row.counter ||
		stop.busy
	) {
		return;
	}

	const { ruleId } = outcome;
	const rule = deps.store.getRule(ruleId);
	const last = deps.store.lastRuleUse(row.taskId);
	const verdict = decide({ brief: body, rule, stop, last });
	const from = row.ruleOutcome ?? "";
	const settle = (at: string, kind: RuleOutcomeKind, reason: string | null) =>
		deps.store.setRuleOutcome(
			row.taskId,
			row.counter,
			at,
			ruleOutcomeText({ ruleId, kind, reason }),
		);
	const option = body.options[body.appliedRule.option];

	if (verdict !== Verdict.Apply || !rule || !option) {
		settle(
			from,
			AFTER_ALL[verdict === Verdict.Apply ? Verdict.Off : verdict],
			null,
		);
		deps.changed();

		return;
	}

	const applying = ruleOutcomeText({
		ruleId,
		kind: RuleOutcomeKind.Applying,
		reason: null,
	});

	if (!deps.store.setRuleOutcome(row.taskId, row.counter, from, applying)) {
		return;
	}

	const refused = await deps.port
		.run(row.taskId, option)
		.catch((error: unknown) => messageOf(error));

	if (refused) {
		settle(applying, RuleOutcomeKind.Failed, refused);
		deps.warn(`rule ${ruleId} on ${row.taskId}: ${refused}`);
		deps.changed();

		return;
	}

	deps.store.recordRuleUse({
		ruleId,
		taskId: row.taskId,
		counter: row.counter,
		stage: stop.stage,
		reason: stop.reason,
		optionLabel: option.label,
		action: option.action,
		at: deps.now(),
	});
	deps.store.addComment({
		taskId: row.taskId,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body: ruleComment(ruleId, rule.text, option.label),
	});
	settle(applying, RuleOutcomeKind.Applied, null);
	deps.changed();
};

// The owner's rules around the projection pass (ADR 0077): each ready brief whose rule is still pending is
// decided once. A failure of one task never stops the others.
export const createRuleApplier = (deps: RuleApplierDeps) => ({
	pass: async () => {
		const pending = deps.store
			.listBriefs()
			.filter(
				(row) =>
					row.state === BriefState.Ready &&
					ruleOutcomeOf(row.ruleOutcome)?.kind === RuleOutcomeKind.Pending,
			);

		for (const row of pending) {
			try {
				await applyOne(deps, row);
			} catch (error) {
				deps.warn(`rule on ${row.taskId}: ${messageOf(error)}`);
			}
		}
	},
});

export type RuleApplier = ReturnType<typeof createRuleApplier>;
