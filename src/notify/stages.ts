import { StageName } from "../flow/index.js";
import { NotifyMode } from "./types.js";

// The one place that says which stages call for a person. A new stage (a neighbour branch's `pr_open`,
// `plan_review`) is one more row: `level` is the lowest mode that announces it, `label` finishes
// "<KEY> ждёт вас: …" when the task has no reason of its own.
type Row = {
	stage: string;
	level: NotifyMode;
	label: string;
	// Whether a person is expected to act; a stage that only reports (done) says so in its text.
	waits: boolean;
	// Whether the task's own `reason` is what it waits for (needs_human); other stages may carry a stale one.
	reasoned: boolean;
};

export const NOTIFY_STAGES: readonly Row[] = [
	{
		stage: StageName.Review,
		level: NotifyMode.Attention,
		label: "ревью",
		waits: true,
		reasoned: false,
	},
	{
		stage: StageName.NeedsHuman,
		level: NotifyMode.Attention,
		label: "нужно решение",
		waits: true,
		reasoned: true,
	},
	{
		stage: "pr_open",
		level: NotifyMode.Attention,
		label: "PR открыт",
		waits: true,
		reasoned: false,
	},
	{
		stage: "plan_review",
		level: NotifyMode.Attention,
		label: "план на подтверждение",
		waits: true,
		reasoned: false,
	},
	{
		stage: StageName.Done,
		level: NotifyMode.All,
		label: "готово",
		waits: false,
		reasoned: false,
	},
];

const MODES = [NotifyMode.Attention, NotifyMode.All];

// The stages `mode` announces; none for off.
export const notifyStages = (mode: NotifyMode): string[] => {
	const rank = MODES.indexOf(mode);

	return rank < 0
		? []
		: NOTIFY_STAGES.filter((row) => MODES.indexOf(row.level) <= rank).map(
				(row) => row.stage,
			);
};

// Every stage any mode announces: a task there is "in a notify stage" whatever the mode.
export const knownNotifyStages = (): string[] =>
	NOTIFY_STAGES.map((row) => row.stage);

const rowOf = (stage: string) =>
	NOTIFY_STAGES.find((row) => row.stage === stage);

export const labelOf = (stage: string) => rowOf(stage)?.label ?? stage;

export const reasonedStage = (stage: string) => rowOf(stage)?.reasoned ?? false;

export const waitsFor = (stage: string) => rowOf(stage)?.waits ?? true;
