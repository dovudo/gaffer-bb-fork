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
	"Do not use tools, open files or run commands: everything you need is below.",
	"Answer with ONLY one JSON object in a ```json … ``` block, with no text before or after. The JSON keys and the enumerated values are literal Russian strings: copy them exactly as written in the schema. Write the free-text values in English.",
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
		"You are sorting unfinished agent sessions (bb threads). For each thread, decide from its data whether any work remains in it. The thread data keys are: заголовок = title, статус = status, проект_bb = bb project, колонка = board column, заметка = note, обновлён = updated at, хвост_вывода = tail of the output.",
		...RULES,
		"",
		"Answer schema:",
		"```json",
		'{"items":[{"id":"<thread id>","незавершено":"да|нет|неясно","состояние":"<1-2 lines: what is done and what is left, in English>","тип":"код|операции|исследование","проектная_подсказка":"<repository/project the work belongs to, or empty>","уверенность":0.0}]}',
		"```",
		"- Exactly one item per id in the list; do not add other ids.",
		'- незавершено (unfinished): "да" = yes, work remains; "нет" = no: the work is finished or there is nothing to continue in the thread (empty, a greeting, a question without a task).',
		'- "неясно" = unclear: the output tail does not show whether the work is finished.',
		'- тип (type): "код" = code, "операции" = operations, "исследование" = research. уверенность (confidence): a number from 0 to 1.',
		"",
		"Threads:",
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
		"You are reviewing unfinished agent sessions and proposing tasks for them in Gaffer (a task board where an agent carries out each task). The thread data keys are: заголовок = title, статус = status, проект_bb = bb project, колонка = board column, заметка = note, обновлён = updated at, хвост_вывода = tail of the output, оценка = the first assessment (незавершено = unfinished, состояние = state, тип = type, проектная_подсказка = project hint).",
		...RULES,
		"",
		"Answer schema:",
		"```json",
		'{"proposals":[{"id":"<thread id>","решение":"продолжить|оставить как есть|закрыть","проект":"<prefix of a Gaffer project from the list, or null>","заголовок":"<short task title>","описание":"<what is done, what is left, where the branch/files are, a link to the source thread>","поток":"код|операции без git"}]}',
		"```",
		"- Exactly one proposal per id in the list.",
		'- решение (decision): "продолжить" = continue: there is clear work left; "оставить как есть" = leave as is: do not touch it; "закрыть" = close: the work is not needed or is finished.',
		"- проект (project): the prefix from the list below that the work belongs to; null if none fits.",
		'- описание (description): self-contained for a new agent, ending with the line "Source thread: @thread:<id>".',
		'- поток (flow): "код" = code, for work that changes a repository; "операции без git" = operations without git, for work that changes no code (server, research, setup).',
		"",
		"Gaffer projects:",
		"```json",
		JSON.stringify(projects, null, 1),
		"```",
		"",
		"Threads with the first assessment and extended context:",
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
