import { Decision, FlowKind } from "../import/types.js";

// The proposal as the UI edits it before "Создать в бэклоге".
export type ImportRow = {
	threadId: string;
	checked: boolean;
	tracker: string;
	title: string;
	description: string;
	flow: FlowKind;
	decision: string;
};

type Proposal = {
	id: string;
	решение: string;
	проект: string | null;
	заголовок: string;
	описание: string;
	поток: string;
};

type TrackerLike = { id: string; prefix: string };

// One row per proposal: the analyst's project when it names a real one; only "продолжить" with a
// project starts checked, so nothing is created that the person did not look at.
export const importRows = (
	proposals: readonly Proposal[],
	trackers: readonly TrackerLike[],
): ImportRow[] =>
	proposals.map((proposal) => {
		const tracker =
			trackers.find(
				(item) => item.prefix === proposal.проект && item.id !== "all",
			)?.id ?? "";

		return {
			threadId: proposal.id,
			checked: proposal.решение === Decision.Continue && tracker !== "",
			tracker,
			title: proposal.заголовок,
			description: proposal.описание,
			flow: proposal.поток === FlowKind.Ops ? FlowKind.Ops : FlowKind.Code,
			decision: proposal.решение,
		};
	});

// The checked rows ready for importApply, or why the button is off.
export const applyItems = (rows: readonly ImportRow[]) => {
	const chosen = rows.filter((row) => row.checked);

	if (chosen.length === 0) {
		return { error: "Отметьте хотя бы одно предложение" } as const;
	}

	const noProject = chosen.find((row) => row.tracker === "");

	if (noProject) {
		return { error: `Выберите проект для «${noProject.title}»` } as const;
	}

	return {
		items: chosen.map((row) => ({
			threadId: row.threadId,
			tracker: row.tracker,
			title: row.title.trim(),
			description: row.description,
			flow: row.flow,
		})),
	} as const;
};

type StageInfo = {
	provider: string;
	model: string;
	tokens: number | null;
	given: number;
} | null;

// "claude-code/claude-haiku-5-5 · дано 12 · токенов 8 400", or the counters alone when bb gives no usage.
export const stageLine = (stage: StageInfo) =>
	stage === null
		? "—"
		: [
				`${stage.provider}/${stage.model}`,
				`дано ${stage.given}`,
				stage.tokens === null
					? "токены: нет данных"
					: `токенов ${stage.tokens.toLocaleString("ru-RU")}`,
			].join(" · ");

export const startLabel = (count: number) =>
	`Запустить выбранные (запустится агентов: ${count})`;
