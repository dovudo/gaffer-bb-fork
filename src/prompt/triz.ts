// TRIZ for the round that must take a different approach (ADR 0062).
export const TRIZ_PRINCIPLES: readonly { name: string; example: string }[] = [
	{
		name: "segmentation",
		example:
			"split the failing migration into per-table steps and run each alone",
	},
	{
		name: "prior action",
		example:
			"create the index or warm the cache before the job that needs it runs",
	},
	{
		name: "inversion",
		example: "instead of pushing data to the service, let the service pull it",
	},
	{
		name: "another dimension",
		example: "move the check from a unit test to a log line or a real request",
	},
	{
		name: "intermediary",
		example: "put a queue or an adapter between the two parts that fight",
	},
	{
		name: "self-service",
		example:
			"let the job report its own status instead of a poller guessing it",
	},
	{
		name: "copying",
		example:
			"reproduce the failure on a copy or a fixture, not on the live system",
	},
	{
		name: "dynamics",
		example: "make a fixed setting adjustable (a flag, a retry that backs off)",
	},
	{
		name: "merging",
		example: "run two near-identical steps as one batch call",
	},
	{
		name: "cushion in advance",
		example: "add a fallback, backup or timeout before the risky step",
	},
];

export const trizTemplate =
	"Different approach required: the previous approach did not move <id>. Contradiction: <improving X worsens Y, or: we need X and not-X>. Ideal final result: <the result arrives by itself, without <cost>>. Try: <one or two TRIZ principles named and applied concretely>.";

export const trizReference = (): string =>
	[
		"TRIZ principles to choose from:",
		...TRIZ_PRINCIPLES.map((item) => `- ${item.name}: ${item.example}`),
	].join("\n");

const PARTS =
	/Contradiction:\s*([\s\S]*?)\s*Ideal final result:\s*([\s\S]*?)\s*Try:\s*([\s\S]*)$/i;
const MIN_PART = 8;

export type TrizParts = {
	contradiction: string;
	ideal: string;
	attempt: string;
};

export const trizParts = (next: string): TrizParts | null => {
	const found = PARTS.exec(next);

	return found
		? {
				contradiction: (found[1] ?? "").trim(),
				ideal: (found[2] ?? "").trim(),
				attempt: (found[3] ?? "").trim(),
			}
		: null;
};

// What is wrong with a `next` that must follow the template; empty when it does.
export const trizProblems = (next: string): string[] => {
	const parts = trizParts(next);

	if (!parts) {
		return [
			'next must contain, in this order, "Contradiction: ...", "Ideal final result: ..." and "Try: ..."',
		];
	}

	const problems = [
		["Contradiction", parts.contradiction],
		["Ideal final result", parts.ideal],
		["Try", parts.attempt],
	].flatMap(([name, text]) =>
		(text ?? "").length < MIN_PART ? [`${name} is empty or too short`] : [],
	);
	const lower = parts.attempt.toLowerCase();

	if (!TRIZ_PRINCIPLES.some((item) => lower.includes(item.name))) {
		problems.push(
			`Try must name a TRIZ principle (${TRIZ_PRINCIPLES.map((item) => item.name).join(", ")}) and apply it concretely`,
		);
	}

	return problems;
};
