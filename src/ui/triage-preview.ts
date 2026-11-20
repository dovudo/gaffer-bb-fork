type Preview = {
	total: number;
	inGaffer: number;
	outside: number;
	unchanged: number;
	cheap: string | null;
	strong: string | null;
	maxProposals: number;
	hermes: boolean;
	// Absent from an older server.
	linear?: boolean;
};

export const TRIAGE_BUTTON = "Найти незаконченное";

const HERMES =
	" И Hermes: его разбор за последние 48 ч (последний, если он закончился в пределах часа); каждая карточка, которая ждёт вас или над которой работает Hermes, станет задачей в проекте Hermes.";

const LINEAR =
	" И Linear: открытые задачи, назначенные вам, которых ещё нет в Gaffer, придут предложениями во «Входящие».";

const NONE = "нет доступной";

// 1 тред, 2 треда, 5 тредов, 11 тредов, 21 тред.
const threads = (count: number) => {
	const tens = count % 100;
	const last = count % 10;

	if (tens >= 11 && tens <= 14) {
		return "тредов";
	}

	return last === 1 ? "тред" : last >= 2 && last <= 4 ? "треда" : "тредов";
};

// The confirmation's sentence: what a click will run.
export const previewText = (preview: Preview): string => {
	const base = `Проверю ${preview.total} ${threads(preview.total)} (${preview.inGaffer} уже в Gaffer, ${preview.outside} вне его)`;
	const models = `дешёвая модель: ${preview.cheap ?? NONE}, сильная для незаконченных: ${preview.strong ?? NONE}, не больше ${preview.maxProposals} предложений`;
	const same =
		preview.unchanged > 0
			? `. ${preview.unchanged} без изменений с прошлой проверки пропущу`
			: "";

	return `${base}; ${models}${same}.${preview.hermes ? HERMES : ""}${preview.linear ? LINEAR : ""}`;
};

// Whether Run is off: a run already goes, or (without Hermes and Linear) there is nothing to check or no model.
export const previewBlocked = (
	preview: (Preview & { busy: boolean; problem: string | null }) | null,
) =>
	preview === null ||
	preview.busy ||
	(!preview.hermes &&
		!preview.linear &&
		(preview.problem !== null || preview.total === 0));
