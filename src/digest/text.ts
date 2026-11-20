import {
	BODY_LIMIT,
	clip,
	cut,
	type Message,
	plural,
	TITLE_LIMIT,
} from "../notify/index.js";
import { backlogTitle } from "../ui/backlog-review.js";
import type { Digest, DigestHandled, DigestTask } from "./types.js";

const KEYS = 5;

const keys = (tasks: readonly DigestTask[]) => {
	const shown = tasks
		.slice(0, KEYS)
		.map((task) => task.key)
		.join(", ");

	return tasks.length > KEYS ? `${shown} +${tasks.length - KEYS}` : shown;
};

// 1234567 → «1,2M», 45000 → «45k».
export const tokensText = (tokens: number) =>
	tokens >= 1_000_000
		? `${(tokens / 1_000_000).toFixed(1).replace(".", ",")}M`
		: tokens >= 1000
			? `${Math.round(tokens / 1000)}k`
			: String(tokens);

type CountedKind = Exclude<keyof DigestHandled, "rules" | "ruleIds">;

const KINDS: readonly [CountedKind, string, string, string][] = [
	["outages", "повтор после сбоя", "повтора после сбоя", "повторов после сбоя"],
	[
		"conflicts",
		"конфликт отдан агенту",
		"конфликта отдано агенту",
		"конфликтов отдано агенту",
	],
	["briefs", "разбор написан", "разбора написано", "разборов написано"],
];

// «по правилам: 3 (№1, №4)» (ADR 0077); empty when no stop was decided by a rule.
export const rulesText = (handled: Pick<DigestHandled, "rules" | "ruleIds">) =>
	handled.rules > 0
		? `по правилам: ${handled.rules} (${handled.ruleIds.map((id) => `№${id}`).join(", ")})`
		: "";

// What Gaffer did by itself, as one phrase; empty when nothing.
export const handledText = (digest: Pick<Digest, "handled">) =>
	[
		...KINDS.flatMap(([kind, one, few, many]) => {
			const count = digest.handled[kind];

			return count > 0 ? [`${count} ${plural(count, one, few, many)}`] : [];
		}),
		rulesText(digest.handled),
	]
		.filter((part) => part !== "")
		.join(", ");

// «Бэклог: 3 задачи выглядят устаревшими — во «Входящих»» when the backlog review flagged some (ADR 0079).
export const backlogLine = (digest: Pick<Digest, "backlog">) =>
	digest.backlog > 0 ? `${backlogTitle(digest.backlog)} — во «Входящих»` : "";

// The daily push (ADR 0074): the counts in the title, a few lines in the body, inside bb's limits.
export const digestMessage = (digest: Digest): Message => {
	const handled = handledText(digest);
	const tokens = digest.tokens
		.map((row) => `${row.project} ${tokensText(row.tokens)}`)
		.join(", ");
	const lines = [
		digest.waiting.length > 0 ? `Ждут вас: ${keys(digest.waiting)}` : "",
		digest.done.length > 0 ? `Готово: ${keys(digest.done)}` : "",
		handled ? `Gaffer сам: ${handled}` : "",
		digest.stuck.length > 0 ? `Застряли: ${keys(digest.stuck)}` : "",
		tokens ? `Токены: ${tokens}` : "",
		backlogLine(digest),
		digest.goals.length > 0
			? `Цели: ${digest.goals.map((goal) => `${goal.key} ${tokensText(goal.tokens)}`).join(", ")}`
			: "",
	].filter((line) => line !== "");

	return {
		title: clip(
			`Сводка Gaffer: ждут вас ${digest.waiting.length}, готово ${digest.done.length}`,
			TITLE_LIMIT,
		),
		body: cut(lines.join("\n"), BODY_LIMIT),
	};
};
