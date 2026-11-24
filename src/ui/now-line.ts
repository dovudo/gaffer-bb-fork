import { LaneId } from "./lane-table.js";

// Who the task waits on right now: gaffer works, the person must act, or nobody (not started, finished).
export type NowWho = "gaffer" | "you" | "idle";

export type NowLine = { who: NowWho; text: string };

export type NowLineInput = {
	// The lane of the task's stage (laneOfStage); undefined while the layout is not loaded.
	lane: LaneId | undefined;
	stageTitle: string;
	blockedBy: readonly string[];
	stopping?: boolean;
	// A task whose effect threw waits on a person in whatever stage it stopped.
	failed?: boolean;
	queueReason?: string | null;
	cycle?: { round: number; maxRounds: number } | null;
	waiting?: { until: string; waitFor: string | null } | null;
};

const NOTHING = "Nothing is needed from you.";

const roundText = (cycle: NowLineInput["cycle"]) =>
	cycle && cycle.round > 0
		? `, round ${cycle.round} of ${cycle.maxRounds}`
		: "";

const backlogText = (blockedBy: readonly string[]) =>
	blockedBy.length > 0
		? `Not started: waits for ${blockedBy.join(", ")}.`
		: "Not started. Drag it to To start and it runs by itself.";

const waitingText = (waiting: NowLineInput["waiting"]) => {
	if (!waiting) {
		return `Waiting. Gaffer wakes the task by itself. ${NOTHING}`;
	}

	const what = waiting.waitFor ? ` (${waiting.waitFor})` : "";

	return `Waiting until ${waiting.until}${what}. Gaffer wakes the task by itself. ${NOTHING}`;
};

const TEXT: Readonly<
	Partial<Record<LaneId, (input: NowLineInput) => NowLine>>
> = {
	[LaneId.Backlog]: (input) => ({
		who: "idle",
		text: backlogText(input.blockedBy),
	}),
	[LaneId.Start]: (input) => ({
		who: "gaffer",
		text: `In the queue: ${input.queueReason ?? "starts when a slot is free"}. ${NOTHING}`,
	}),
	[LaneId.Planning]: (input) => ({
		who: "gaffer",
		text: `Gaffer is planning: ${input.stageTitle}. You will review the plan before anything starts.`,
	}),
	[LaneId.Working]: (input) => ({
		who: "gaffer",
		text: `Gaffer is working: ${input.stageTitle}${roundText(input.cycle)}. ${NOTHING}`,
	}),
	[LaneId.Checking]: (input) => ({
		who: "gaffer",
		text: `Gaffer is checking the work: ${input.stageTitle}${roundText(input.cycle)}. ${NOTHING}`,
	}),
	[LaneId.Pr]: (input) => ({
		who: "gaffer",
		text: `Delivery: ${input.stageTitle}. Gaffer finishes the task when the change is merged.`,
	}),
	[LaneId.Waiting]: (input) => ({
		who: "gaffer",
		text: waitingText(input.waiting),
	}),
	[LaneId.Review]: (input) => ({
		who: "you",
		text: `The result is ready: ${input.stageTitle}. Accept it or send it back with a comment.`,
	}),
	[LaneId.NeedsYou]: (input) => ({
		who: "you",
		text: `Waits for you: ${input.stageTitle}. The buttons below say what you can do.`,
	}),
};

// One sentence at the top of the task panel: what happens to the task now and whether the person must act.
// Null for a finished task, a goal and an unknown lane: there is nothing to say.
export const nowLine = (input: NowLineInput): NowLine | null => {
	if (input.failed) {
		return {
			who: "you",
			text: `Stopped on an error in ${input.stageTitle}. It waits for you: the message below says what failed.`,
		};
	}

	if (input.stopping) {
		return { who: "gaffer", text: "Stopping the agent…" };
	}

	return input.lane === undefined ? null : (TEXT[input.lane]?.(input) ?? null);
};
