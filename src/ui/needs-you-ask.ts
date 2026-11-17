// What a task under "Needs you" asks of the person: one question, why, the one or two actions that answer it,
// and whether an answer box is shown. Read from the stop reason the engine stored and the stage's actions.

export enum AskKind {
	// The model, the agent or the server could not be reached; gaffer retries by itself.
	Outage = "outage",
	// An agent or the evaluator asked a question; the person answers in words.
	Question = "question",
	// The project's checks kept failing.
	Checks = "checks",
	// The AI reviewer still finds problems after its last round.
	Findings = "findings",
	// The base branch changed and the merge conflicts.
	Conflict = "conflict",
	// The evaluator loop stopped: no progress, out of scope, rounds or budget used up.
	Stalled = "stalled",
	Other = "other",
}

export type NeedsYouAsk = {
	kind: AskKind;
	// One question to the person.
	ask: string;
	// One sentence: why the task stopped, in plain words.
	why: string;
	// The stage actions that answer the question, best first, only those the stage offers.
	primary: string[];
	// An answer box is shown; its text goes with the `answer` action.
	answer: boolean;
	// For an outage: Gaffer's next retry by itself, as the engine planned it; null for any other kind or unknown.
	autoRetry: AutoRetry | null;
};

// The next automatic retry of an outage: when (epoch ms) and which attempt of how many. `at` is null when
// the retries of this plugin start are used up and the task waits for a person.
export type AutoRetry = { at: number | null; attempt: number; of: number };

// Faults of the machinery around a task, not of the task: a later try usually works. A reviewer or evaluator
// that timed out, vanished or ended its turn without a verdict, or whose checkout could not be made, is one
// too; a thread blocked on an approval is not (a person has to allow it).
const OUTAGE =
	/did not run: no (reviewer|evaluator) is available|Host is not connected|is not connected|Cannot use a pool|HTTP 50[0234]|ECONNRESET|socket hang up|did not decide within|provider not available|failed to start|the thread ended as error|thread \S+ ended as (error|timeout|gone|unreachable)|the (reviewer|evaluator) gave no (VERDICT line|answer|verdict)|: gave no verdict|could not prepare the (reviewer|evaluator)'s checkout/i;

// The step an outage stopped and the stage action that runs it again.
const RETRY_OF: [RegExp, string, string][] = [
	[/^AI review/i, "aiRetry", "AI review"],
	[/^Effect aiReview/i, "aiRetry", "AI review"],
	[/^Evaluator/i, "evalRetry", "evaluation"],
	[/^Effect evaluate/i, "evalRetry", "evaluation"],
];

const firstSentence = (text: string) => {
	const line = text.trim().split("\n")[0] ?? "";
	const end = line.search(/[.;:](\s|$)/);

	return (end > 0 ? line.slice(0, end) : line).slice(0, 200);
};

const offered = (wanted: string[], actions: readonly string[]) =>
	wanted.filter((effect) => actions.includes(effect));

// The action that repeats the step an outage stopped: AI review and evaluation have their own, anything else
// (the build, the checks, the start of the agent) runs a new builder round with the context kept.
export const outageRetry = (
	reason: string,
): { effect: string; step: string } | null => {
	// Checks that ran to the end failed on their own; their output may mention anything.
	if (
		/^verify failed after/i.test(reason) ||
		!OUTAGE.test(reason.slice(0, 400))
	) {
		return null;
	}

	const found = RETRY_OF.find(([pattern]) => pattern.test(reason));

	return found
		? { effect: found[1], step: found[2] }
		: { effect: "rebuild", step: "work" };
};

const STALLED =
	/^Evaluator: (stalled|the builder went out of scope|rounds exhausted)|^Token budget exceeded/;

export const needsYouAsk = (input: {
	reason: string | null;
	actions: readonly string[];
	conflict: boolean;
	// What the engine knows of its next retry of an outage (the task detail's `outageRetry`); absent is unknown.
	autoRetry?: AutoRetry | null;
}): NeedsYouAsk => {
	const reason = input.reason?.trim() ?? "";
	const { actions } = input;
	const canAnswer = actions.includes("answer");

	if (input.conflict || /^merge conflict/i.test(reason)) {
		return {
			kind: AskKind.Conflict,
			ask: "Main changed under this task and the merge conflicts. Let an agent resolve it?",
			why: firstSentence(reason) || "The merge conflicts with main.",
			primary: [],
			answer: false,
			autoRetry: null,
		};
	}

	const outage = outageRetry(reason);

	if (outage) {
		return {
			kind: AskKind.Outage,
			ask: `Nothing to decide: the ${outage.step} stopped on a connection or service failure. Gaffer retries by itself; retry now?`,
			why: "A connection or service failure, not a problem with the task.",
			primary: offered([outage.effect], actions),
			answer: false,
			autoRetry: input.autoRetry ?? null,
		};
	}

	if (
		/^Evaluator needs you/.test(reason) ||
		(canAnswer &&
			reason !== "" &&
			!/^(verify failed|Effect |Evaluator|AI review|Token budget)/i.test(
				reason,
			))
	) {
		const question = reason.replace(/^Evaluator needs you:?\s*/, "");

		return {
			kind: AskKind.Question,
			ask: question || "The agent asked you a question.",
			why: "An agent needs your answer to go on.",
			primary: [],
			answer: canAnswer,
			autoRetry: null,
		};
	}

	if (/^AI review: blocking findings remain/i.test(reason)) {
		return {
			kind: AskKind.Findings,
			ask: "The AI reviewer still finds problems after its last round. Send the agent back to fix them?",
			why: reason
				.replace(/^AI review: blocking findings remain after [^:]*:\s*/i, "")
				.split(" | ")
				.map((finding) => `• ${finding}`)
				.join("\n"),
			primary: offered(["rebuild", "toReview"], actions),
			answer: false,
			autoRetry: null,
		};
	}

	if (/^verify failed/i.test(reason)) {
		return {
			kind: AskKind.Checks,
			ask: "The project's checks still fail. Give the agent another round, with a hint if you have one?",
			why: "The checks below failed every attempt.",
			primary: offered(["rebuild", "investigate"], actions),
			answer: false,
			autoRetry: null,
		};
	}

	if (STALLED.test(reason)) {
		return {
			kind: AskKind.Stalled,
			ask: "The work stopped moving. Point the agent in a direction, or start it over?",
			why: firstSentence(reason),
			primary: offered(["rebuild", "restart", "retry"], actions).slice(0, 2),
			answer: false,
			autoRetry: null,
		};
	}

	return {
		kind: AskKind.Other,
		ask: "Gaffer stopped this task. Run it again?",
		why: firstSentence(reason) || "The reason was not recorded.",
		primary: offered(["rebuild", "investigate"], actions),
		answer: false,
		autoRetry: null,
	};
};
