import { type Contract, isWant } from "../contract/index.js";
import type { PreCheck } from "../flow/index.js";
import { fallbackSteps } from "../precheck/index.js";
import type { ReviewDecision } from "./schema-review-lane.js";

type File = { path: string; added: number; removed: number };

const LINE = 200;
const DONE_LINES = 3;
const FALLBACK_RISKS = 2;

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const clip = (text: string) =>
	text.length > LINE ? `${text.slice(0, LINE - 1)}…` : text;

// What was done in 1–3 lines: the builder's last message, else the contract's goal.
export const doneLines = (report: string, contract: Contract | undefined) => {
	const lines = report
		.split(/\r?\n/)
		.map((line) => oneLine(line.replace(/^[#>*\-\s]+/, "")))
		.filter((line) => line !== "")
		.slice(0, DONE_LINES)
		.map(clip);

	return lines.length > 0
		? lines
		: contract
			? [clip(oneLine(contract.goal))]
			: [];
};

export const stepsOf = (
	check: PreCheck | undefined,
	contract: Contract | undefined,
): Pick<ReviewDecision, "steps" | "fallbackSteps"> =>
	check?.howToCheck
		? { steps: check.howToCheck, fallbackSteps: false }
		: { steps: contract ? fallbackSteps(contract) : [], fallbackSteps: true };

export const criteriaOf = (contract: Contract | undefined) =>
	(contract?.criteria ?? []).map((item) => ({
		id: item.id,
		text: item.text,
		status: item.status,
		kind: item.check.kind,
		want: isWant(item),
		evidence: item.evidence ? clip(oneLine(item.evidence)) : null,
	}));

export const diffOf = (files: readonly File[]) =>
	files.length === 0
		? null
		: {
				files: files.length,
				added: files.reduce((sum, file) => sum + file.added, 0),
				removed: files.reduce((sum, file) => sum + file.removed, 0),
			};

// The evaluator's risky files, else the largest changes, said as such.
export const risksOf = (
	check: PreCheck | undefined,
	files: readonly File[],
): Pick<ReviewDecision, "risks" | "fallbackRisks"> =>
	check?.risks
		? { risks: check.risks, fallbackRisks: false }
		: {
				risks: [...files]
					.sort((a, b) => b.added + b.removed - (a.added + a.removed))
					.slice(0, FALLBACK_RISKS)
					.map((file) => ({
						file: file.path,
						why: `крупнейшее изменение (+${file.added} −${file.removed})`,
					})),
				fallbackRisks: true,
			};
