import type { Brief } from "./types.js";

// IDEF0 completeness of a brief (ADR 0062): Inputs, Controls, Outputs and Mechanisms, read from the existing fields.
export enum Icom {
	Inputs = "Inputs",
	Controls = "Controls",
	Outputs = "Outputs",
	Mechanisms = "Mechanisms",
}

const MIN_DESCRIPTION = 20;

export const icomPresent = (brief: Brief): Record<Icom, boolean> => {
	const { contract } = brief;

	return {
		[Icom.Inputs]: brief.description.trim().length >= MIN_DESCRIPTION,
		[Icom.Controls]:
			contract.outOfScope.length > 0 ||
			contract.gates.length > 0 ||
			contract.assumptions.length > 0,
		[Icom.Outputs]: contract.criteria.length > 0,
		[Icom.Mechanisms]:
			Boolean(contract.runbook?.trim()) ||
			contract.criteria.some((item) => item.check.kind !== "owner"),
	};
};

const HINT: Record<Icom, string> = {
	[Icom.Inputs]:
		"description says what exists and is given (at least a sentence of context)",
	[Icom.Controls]:
		"give at least one of outOfScope, gates or assumptions (the constraints)",
	[Icom.Outputs]: "give the criteria (the deliverables)",
	[Icom.Mechanisms]:
		"give a runbook, or a criterion the evaluator can check with a command or by inspecting (who does the work and how it is verified)",
};

// Empty when all four parts are there.
export const icomProblems = (brief: Brief): string[] => {
	const present = icomPresent(brief);
	const missing = Object.values(Icom).filter((part) => !present[part]);

	return missing.length === 0
		? []
		: [
				`brief is missing IDEF0 parts: ${missing.map((part) => `${part} (${HINT[part]})`).join("; ")}`,
			];
};
