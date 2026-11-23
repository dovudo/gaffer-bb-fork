import { StuckKind } from "./types.js";

const HOUR = 3_600_000;

export const hoursOf = (ms: number) => Math.max(1, Math.round(ms / HOUR));

// The one message a silent builder gets, in the language of the builder prompts (src/prompt).
export const nudgeText = (silentMs: number) =>
	`Gaffer: there has been no progress on this task for ${hoursOf(silentMs)} h. Continue the work, or write here what is blocking you.`;

// What the task's comments say about the nudge, for the owner.
export const nudgeComment = (
	kind: StuckKind,
	stage: string,
	effect: string | null,
	silentMs: number,
	afterMs: number,
) => {
	const hours = hoursOf(silentMs);
	const later = `Если через ${hoursOf(afterMs)} ч ничего не изменится, задача придёт к вам.`;

	switch (kind) {
		case StuckKind.Silent:
			return `Gaffer: задача ${hours} ч без движения в стадии ${stage}; агенту отправлено напоминание: продолжить работу или написать, что мешает. ${later}`;
		case StuckKind.Ended:
			return `Gaffer: агент задачи остановился (поток с ошибкой или удалён), а задача ${hours} ч стоит в стадии ${stage}; Gaffer завершил шаг, дальше решает проверка. ${later}`;
		case StuckKind.Effect:
			return `Gaffer: шаг «${effect ?? stage}» идёт уже ${hours} ч без результата. ${later}`;
		case StuckKind.Idle:
			return `Gaffer: задача ${hours} ч стоит в стадии ${stage}, и ничего не происходит. ${later}`;
	}
};

// The reason of the park, in plain Russian: what hangs, what Gaffer tried, what the owner decides.
export const parkReason = (
	kind: StuckKind,
	stage: string,
	effect: string | null,
	silentMs: number,
) => {
	const hours = hoursOf(silentMs);
	const what =
		kind === StuckKind.Effect
			? `шаг «${effect ?? stage}» шёл без результата, Gaffer его остановил`
			: kind === StuckKind.Silent
				? `агент в стадии ${stage} молчит, напоминание не помогло`
				: `задача стоит в стадии ${stage} без движения, попытка Gaffer сдвинуть её не помогла`;

	return `Задача зависла: ${what} (${hours} ч). Посмотрите поток агента и решите: продолжить, перезапустить или отменить.`;
};
