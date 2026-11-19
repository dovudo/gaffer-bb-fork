import { BlockKind } from "../blocks/index.js";
import { DragRule, type FlowSpec } from "../spec/index.js";
import { HermesStage } from "./stages.js";

export const HERMES_FLOW_NAME = "hermes";

// Per stage: the `goto` action that moves a task there, its label, the column title and icon.
const STAGES: Record<
	HermesStage,
	{ effect: string; label: string; title: string; icon: string }
> = {
	[HermesStage.Later]: {
		effect: "toLater",
		label: "Отложено в Hermes",
		title: "Отложено",
		icon: "circle-dashed",
	},
	[HermesStage.Owner]: {
		effect: "toOwner",
		label: "Hermes ждёт вас",
		title: "Нужны вы",
		icon: "alert-triangle",
	},
	[HermesStage.Hermes]: {
		effect: "toHermes",
		label: "Hermes работает",
		title: "Hermes работает",
		icon: "hammer",
	},
	[HermesStage.Check]: {
		effect: "toCheck",
		label: "Hermes ответил",
		title: "Проверьте ответ Hermes",
		icon: "eye",
	},
	[HermesStage.Done]: {
		effect: "toDone",
		label: "Закрыто в Hermes",
		title: "Сделано",
		icon: "check-circle",
	},
	[HermesStage.Dismissed]: {
		effect: "toDismissed",
		label: "Не нужно в Hermes",
		title: "Не нужно",
		icon: "x-circle",
	},
};

// The action that moves a mirrored task to `stage`.
export const moveTo = (stage: HermesStage) => STAGES[stage].effect;

// A person decides in `needs_human` and `checking`; Hermes works in `hermes_working` (no builder, no checks).
const ATTENTION: Partial<Record<HermesStage, boolean>> = {
	[HermesStage.Owner]: true,
	[HermesStage.Hermes]: false,
	[HermesStage.Check]: true,
};

const ALL = Object.values(HermesStage);

// Every stage can reach every other: Hermes is the truth and the sync follows it. No git, no checks, no
// review, no merge; cards are not dragged, the sync and the card's buttons move them.
export const HERMES_FLOW: FlowSpec = {
	name: HERMES_FLOW_NAME,
	stages: Object.fromEntries(
		ALL.map((stage) => [
			stage,
			{
				actions: ALL.filter((other) => other !== stage).map(moveTo),
				...(ATTENTION[stage] === undefined
					? {}
					: { attention: ATTENTION[stage] }),
			},
		]),
	),
	effects: Object.fromEntries(
		ALL.map((stage) => [
			moveTo(stage),
			{ block: BlockKind.Goto, params: { stage }, label: STAGES[stage].label },
		]),
	),
	columns: ALL.map((stage) => ({
		stage,
		title: STAGES[stage].title,
		icon: STAGES[stage].icon,
		drag: DragRule.Locked,
		drop: false,
	})),
};
