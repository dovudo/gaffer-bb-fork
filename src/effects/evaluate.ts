import type { Effect, Result } from "gaffer";
import { readContract, recordEvaluation } from "../contract/index.js";
import {
	decide,
	gateFound,
	limitedWait,
	Outcome,
	type Route,
	VERDICT_TOOL,
} from "../evaluator/index.js";
import type { BoardData } from "../flow/index.js";
import { verdictBrief } from "../owner-questions/brief.js";
import { recordEvaluatorQuestion } from "../owner-questions/record.js";
import { checkSectionOf, evaluatorPrompt } from "../prompt/index.js";
import { HumanCheck } from "../settings/index.js";
import { substituteLine } from "./ai-review-run.js";
import { reviewDirOf } from "./ai-review-steps.js";
import { type Clock, realClock } from "./ai-review-wait.js";
import { baseRefOf } from "./base-ref.js";
import { stopIfOver } from "./budget.js";
import { evaluationComment, unmetWants } from "./evaluate-comment.js";
import { checkBeforeReview } from "./evaluate-precheck.js";
import { evaluatorsOf } from "./evaluate-reviewers.js";
import { doneTarget, resultOf, unjudged } from "./evaluate-route.js";
import { evaluateWithFallback } from "./evaluate-run.js";
import {
	prepareCopy,
	readChanges,
	readProgress,
	removeCopy,
} from "./evaluate-steps.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import { readSettings } from "./settings.js";
import { goTo, needsHuman } from "./shared.js";
import { spawnTarget } from "./target.js";
import type { EvaluateParams } from "./types.js";

const comment = (ports: Ports, run: Run, author: string, body: string) =>
	run.step("evaluate: comment", async () => {
		ports.comment(run.task.data.taskId, body, author);

		return true;
	});

// The evaluation could not run. A person decides; the task is never passed on unchecked.
const unavailable = async (
	ports: Ports,
	run: Run,
	params: EvaluateParams,
	reason: string,
): Promise<Result<BoardData>> => {
	await comment(
		ports,
		run,
		params.author,
		`**Evaluator did not run.** ${reason}. The task is unchecked and waits for your decision.`,
	);

	return unjudged(needsHuman(`Evaluator did not run: ${reason}`));
};

// The evaluator loop's judge (ADR 0052). Steps: contract, settings, [changes, workspace], progress, per candidate
// [model, spawn, attach, arm, wait, tokens, verdict], cleanup, [budget], record, [wait limits], [pre-review, clear or
// return notice] (ADR 0083), close, comment, [wait note], [completed note].
export const evaluateEffectWith =
	(clock: Clock) =>
	(ports: Ports, params: EvaluateParams): Effect<BoardData> => ({
		run: async (run) => {
			const { data } = run.task;
			const before = await run.step(
				"evaluate: contract",
				async () => readContract(ports.store, data.taskId) ?? null,
			);

			// No contract: nothing to judge against, the task goes on as it did before the loop existed.
			if (!before) {
				return goTo(params.plain ?? params.done);
			}

			const read = await readSettings(ports, run);

			if ("error" in read) {
				return unavailable(ports, run, params, read.error);
			}

			const { settings } = read;
			// One flow serves both modes: the flow's own `autoComplete` wins, else the project's `humanCheck` (ADR 0056).
			const autoComplete =
				params.autoComplete ?? settings.humanCheck === HumanCheck.Gated;
			const target = spawnTarget(ports, data, settings);

			if ("error" in target) {
				return unavailable(ports, run, params, target.error);
			}

			const round = (data.evalRound ?? 0) + 1;
			const { worktreePath } = target;
			const withGit = Boolean(data.branch) && !data.noGit;
			let files: string[] | null = null;
			let judged: string | null = null;
			let directory = worktreePath;

			if (withGit) {
				const changes = await readChanges(
					ports,
					run,
					worktreePath,
					baseRefOf(settings),
				);

				if ("error" in changes) {
					return unavailable(
						ports,
						run,
						params,
						`could not read the changes: ${changes.error}`,
					);
				}

				const copy = await prepareCopy(
					ports,
					run,
					worktreePath,
					changes.sha,
					settings.install,
				);

				if ("error" in copy) {
					return unavailable(
						ports,
						run,
						params,
						`could not prepare the evaluator's checkout: ${copy.error}`,
					);
				}

				files = changes.files;
				judged = changes.sha;
				directory = reviewDirOf(worktreePath);
			}

			const progress = await readProgress(ports, run, worktreePath);
			const reply = await evaluateWithFallback(
				ports,
				run,
				params,
				evaluatorsOf(params),
				clock,
				{
					target,
					machineId: target.preset.machineId,
					place: {
						bbProjectId: target.bbProjectId,
						path: settings.repoPath ?? target.worktreePath,
					},
					directory,
					round,
					pivoted: data.evalPivoted ?? false,
					stalled: data.evalStalled ?? 0,
					majorDrift: data.evalMajorDrift ?? 0,
					maxRounds: params.maxRounds,
					prompt: evaluatorPrompt({
						key: target.task.key,
						contract: before,
						progress,
						round,
						maxRounds: params.maxRounds,
						files,
						directory,
						cut: data.evalCut ?? false,
						tool: VERDICT_TOOL,
						now: new Date().toISOString(),
						projectRunbook: settings.runbook,
						questions: ports.store.listOwnerQuestions(data.taskId),
						stalled: data.evalStalled ?? 0,
						majorDrift: data.evalMajorDrift ?? 0,
						differentApproach: data.evalPivoted ?? false,
						checkSection: checkSectionOf(target.task.description),
					}),
				},
			);

			if (withGit) {
				await removeCopy(ports, run, worktreePath);
			}

			if ("error" in reply) {
				return unavailable(ports, run, params, reply.error);
			}

			// The evaluator's turn may have used up the task's budget: its report is kept as a comment, not applied.
			const over = await stopIfOver(ports, run, settings, reply.threadId);

			if (over) {
				await comment(
					ports,
					run,
					params.author,
					`**Evaluator (${reply.reviewer.model}): ${reply.verdict.verdict}, not applied: the task's token budget is used up.**`,
				);

				return over;
			}

			const recorded = await run.step("evaluate: record", async () =>
				recordEvaluation(ports.store, data.taskId, reply.verdict.criteria),
			);

			if (!recorded.ok) {
				return unavailable(
					ports,
					run,
					params,
					`the verdict does not fit the contract any more: ${recorded.errors.join("; ")}`,
				);
			}

			// An `owner` verdict, blocking or not, is kept in the owner's queue (ADR 0057); a replay keeps the row.
			const asked =
				reply.verdict.verdict === Outcome.Owner && reply.verdict.question
					? await run.step("evaluate: owner question", async () => {
							const row = recordEvaluatorQuestion(
								ports.store,
								data.taskId,
								reply.verdict.question ?? "",
								reply.verdict.blocking,
								verdictBrief(reply.verdict),
							);

							return { id: row.id, blocking: row.blocking, text: row.question };
						})
					: null;

			const decision = decide({
				before,
				after: recorded.contract,
				verdict: reply.verdict,
				data,
				round,
				maxRounds: params.maxRounds,
			});
			// A task that completes without a person never does so with a gate open: besides the evaluator's own `gate`
			// and owner criteria, a builder's `Needs owner` or a gated contract with no report stops it (ADR 0056).
			const gate =
				autoComplete && decision.route.to === "done" && !decision.route.human
					? gateFound(before, progress)
					: null;
			const unsupported: Route =
				decision.route.to === "wait" && params.wait === undefined
					? { to: "human", reason: "wait is not supported by this flow" }
					: gate !== null
						? { to: "done", human: true, why: gate }
						: decision.route;
			// A wait is kept inside the time and count limits (ADR 0053); the step fixes the time over a replay.
			const { route: judgedRoute, note } =
				unsupported.to === "wait"
					? await run.step("evaluate: wait limits", async () =>
							limitedWait(unsupported, {
								count: data.waitCount ?? 0,
								now: (ports.now ?? Date.now)(),
								maxHours: settings.maxWaitHours,
							}),
						)
					: { route: unsupported, note: null };

			const resolved = { ...params, autoComplete };
			// The check before Review (ADR 0083): a `done` that does not complete by itself enters Review only clean.
			const checked = await checkBeforeReview(ports, run, {
				params,
				decision,
				route: judgedRoute,
				verdict: reply.verdict,
				contract: recorded.contract,
				judged,
				round,
				auto:
					judgedRoute.to === "done" &&
					autoComplete &&
					params.auto !== undefined &&
					doneTarget(judgedRoute.human, resolved) === params.auto,
			});
			const { route } = checked;

			await run.step("evaluate: close", async () => {
				ports.store.clearVerdict(data.taskId);

				return true;
			});
			await comment(
				ports,
				run,
				params.author,
				evaluationComment({
					round,
					maxRounds: params.maxRounds,
					route,
					verdict: reply.verdict,
					after: recorded.contract,
					asked,
					substitute:
						reply.replaced.length > 0
							? substituteLine(reply.reviewer, reply.replaced)
							: "",
				}),
			);

			if (note) {
				await run.step("evaluate: wait note", async () => {
					ports.comment(data.taskId, `Gaffer: ${note}`);

					return true;
				});
			}

			// Finished with no person: a person's check is skipped on purpose, so it is said on the task (ADR 0056).
			if (
				route.to === "done" &&
				autoComplete &&
				params.auto !== undefined &&
				doneTarget(route.human, resolved) === params.auto
			) {
				await run.step("evaluate: completed note", async () => {
					ports.comment(
						data.taskId,
						unmetWants(recorded.contract).length === 0
							? `Completed without a human check: all ${recorded.contract.criteria.length} criteria passed`
							: `Completed without a human check: all must criteria passed; wants not met: ${unmetWants(recorded.contract).join(", ")}`,
						params.author,
					);

					return true;
				});
			}

			return resultOf(
				{ ...checked.decision, route },
				resolved,
				judged,
				checked.record,
			);
		},
	});

export const evaluateEffect = evaluateEffectWith(realClock);
