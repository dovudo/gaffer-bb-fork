// «Что начинать» of the Focus view (ADR 0091): the start questions (pending triage proposals, ADR 0063), each with
// its one-line recommendation. «Отложить» keeps a proposal's id in this browser: it leaves the section until the
// proposal is decided or replaced; the board still shows it under Needs you.
import { firstSentences } from "./decision-happened.js";

export type StartRow = { proposal?: { id: string } | null | undefined };

// The proposal's first sentence answers «Взять в работу?» (src/triage/prompts.ts).
export const startLine = (summary: string) =>
	firstSentences(summary, 1)[0] ?? "";

// A stored list of put-off proposal ids; anything else is read as none.
export const isIdList = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every((item) => typeof item === "string");

export const isSnoozed = (row: StartRow, snoozed: readonly string[]) =>
	row.proposal ? snoozed.includes(row.proposal.id) : false;

// The start questions shown: those not put off.
export const shownStarts = <Row extends StartRow>(
	rows: readonly Row[],
	snoozed: readonly string[],
) => rows.filter((row) => !isSnoozed(row, snoozed));

// The put-off ids whose proposal still waits; the rest are dropped from storage.
export const liveSnoozes = (
	snoozed: readonly string[],
	rows: readonly StartRow[],
) => snoozed.filter((id) => rows.some((row) => row.proposal?.id === id));
