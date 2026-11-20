import { plural } from "../notify/plural.js";

// The Inbox card of the backlog review (ADR 0079): «Бэклог: 3 задачи выглядят устаревшими».
export const backlogTitle = (count: number) =>
	`Бэклог: ${count} ${plural(count, "задача выглядит", "задачи выглядят", "задач выглядят")} устаревш${count % 10 === 1 && count % 100 !== 11 ? "ей" : "ими"}`;

const VERDICTS: Record<string, string> = {
	stale: "устарела",
	duplicate: "повтор",
	"done-elsewhere": "уже сделано",
	unclear: "неясно",
};

// The short verdict on a row; a duplicate names the task it repeats.
export const verdictLabel = (verdict: string, duplicateOf: string | null) =>
	verdict === "duplicate" && duplicateOf
		? `повтор ${duplicateOf}`
		: (VERDICTS[verdict] ?? verdict);

// What «Проверить бэклог» did, in one line.
export const reviewRunLine = (result: {
	started: number | null;
	running: boolean;
}) => {
	if (result.started === null) {
		return "Проверка начнётся через секунду";
	}

	if (result.started > 0) {
		return `Проверка идёт: ${result.started} ${plural(result.started, "проект", "проекта", "проектов")}; итог появится во «Входящих»`;
	}

	return result.running
		? "Проверка уже идёт"
		: "В бэклоге нет задач старше недели, которые стоит проверить";
};
