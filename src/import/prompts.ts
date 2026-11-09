import type { TriageItem } from "./schemas.js";
import type { Candidate } from "./types.js";

// What the strong model knows about a Gaffer project, to pick one.
export type ProjectHint = {
	prefix: string;
	name: string;
	bbProject: string;
	machine: string;
};

const RULES = [
	"Не используй инструменты, не открывай файлы и не запускай команды: всё нужное есть ниже.",
	"Ответь ТОЛЬКО одним JSON-объектом в блоке ```json … ```, без текста до и после.",
];

const packetOf = (candidate: Candidate) => ({
	id: candidate.id,
	заголовок: candidate.title,
	статус: candidate.status,
	проект_bb: candidate.bbProjectName,
	колонка: candidate.column,
	заметка: candidate.note,
	обновлён: new Date(candidate.updatedAt).toISOString(),
	хвост_вывода: candidate.excerpt,
});

// Stage B: a cheap model sorts every candidate at once.
export const triagePrompt = (candidates: readonly Candidate[]) =>
	[
		"Ты сортируешь незавершённые сессии агентов (треды bb). Для каждого треда реши по его данным, осталась ли в нём работа.",
		...RULES,
		"",
		"Схема ответа:",
		"```json",
		'{"items":[{"id":"<id треда>","незавершено":"да|нет|неясно","состояние":"<1–2 строки: что сделано и что осталось>","тип":"код|операции|исследование","проектная_подсказка":"<репозиторий/проект, к которому относится работа, или пусто>","уверенность":0.0}]}',
		"```",
		"- Ровно один элемент на каждый id из списка, других id не добавляй.",
		"- «нет»: работа доведена до конца или в треде нечего продолжать (пустой, приветствие, вопрос без задачи).",
		"- «неясно»: по хвосту вывода нельзя понять, закончена ли работа.",
		"- уверенность: число от 0 до 1.",
		"",
		"Треды:",
		"```json",
		JSON.stringify(candidates.map(packetOf), null, 1),
		"```",
	].join("\n");

export const EXTENDED_CHARS = 6000;

// Stage C: the strong model proposes tasks for the threads stage B kept.
export const proposalPrompt = (
	kept: readonly {
		candidate: Candidate;
		triage: TriageItem;
		context: string;
	}[],
	projects: readonly ProjectHint[],
) =>
	[
		"Ты разбираешь незавершённые сессии агентов и предлагаешь по ним задачи для Gaffer (доска задач, где задачу выполняет агент).",
		...RULES,
		"",
		"Схема ответа:",
		"```json",
		'{"proposals":[{"id":"<id треда>","решение":"продолжить|оставить как есть|закрыть","проект":"<префикс Gaffer-проекта из списка или null>","заголовок":"<короткий заголовок задачи>","описание":"<что сделано, что осталось, где ветка/файлы, ссылка на исходный тред>","поток":"код|операции без git"}]}',
		"```",
		"- Ровно одно предложение на каждый id из списка.",
		"- «продолжить» — есть понятная оставшаяся работа; «оставить как есть» — трогать не нужно; «закрыть» — работа не нужна или завершена.",
		"- проект: префикс из списка ниже, к которому относится работа; null, если ни один не подходит.",
		"- описание: самодостаточное для нового агента, в конце строка «Исходный тред: @thread:<id>».",
		"- поток «операции без git» — для работы без правки кода (сервер, исследование, настройка).",
		"",
		"Gaffer-проекты:",
		"```json",
		JSON.stringify(projects, null, 1),
		"```",
		"",
		"Треды с первичной оценкой и расширенным контекстом:",
		"```json",
		JSON.stringify(
			kept.map(({ candidate, triage, context }) => ({
				...packetOf(candidate),
				хвост_вывода: context,
				оценка: {
					незавершено: triage.незавершено,
					состояние: triage.состояние,
					тип: triage.тип,
					проектная_подсказка: triage.проектная_подсказка,
				},
			})),
			null,
			1,
		),
		"```",
	].join("\n");
