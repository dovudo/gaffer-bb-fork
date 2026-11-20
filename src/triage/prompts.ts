import { type Source, SourceKind, type TriageItem } from "./types.js";

const RULES = [
	"Do not use tools, open files or run commands: everything you need is below.",
	"Answer with ONLY one JSON object in a ```json … ``` block, with no text before or after. Write the free-text values in English.",
];

const packetOf = (source: Source) => ({
	ref: source.ref,
	kind: source.kind,
	title: source.title,
	project: source.bbProjectName,
	updated: new Date(source.updatedAt).toISOString(),
	...(source.kind === SourceKind.Thread
		? {
				threadStatus: source.status,
				boardColumn: source.column,
				note: source.note,
			}
		: {
				stage: source.task?.stage,
				description: source.task?.description,
				goal: source.task?.goal,
				criteria: source.task?.criteria,
				lastStopReason: source.task?.stopReason,
			}),
	outputTail: source.tail,
});

// The cheap model: where did each source stop, did it reach its logical end.
export const triagePrompt = (sources: readonly Source[]) =>
	[
		"You are checking agent work for completeness. Each item is either a bb thread (an agent session) or a Gaffer task whose agent has stopped. For each, decide from its data where the work stopped and whether the logical end was reached.",
		...RULES,
		"",
		"Answer schema:",
		"```json",
		'{"items":[{"ref":"<ref>","verdict":"finished|unfinished|unclear","stoppedAt":"<1-2 lines: where it stopped and what is left>","evidence":"<what you relied on: a quote or fact from the data>"}]}',
		"```",
		"- Exactly one item per ref in the list; no other refs.",
		'- "finished": the work reached its end, or there is nothing to continue (empty, a greeting, a question without a task).',
		'- "unfinished": work remains and the data shows it.',
		'- "unclear": the data does not show whether it is finished.',
		"",
		"Items:",
		"```json",
		JSON.stringify(sources.map(packetOf), null, 1),
		"```",
	].join("\n");

export const EXTENDED_CHARS = 6000;

export type ProjectChoice = { prefix: string; name: string };

const BRIEF_SHAPE = [
	'"brief": {',
	'  "title": "<short task title>",',
	'  "description": "<context for an agent that saw nothing: what exists, what is done, what is left, where the files or branch are; ends with the line: Source thread: @thread:<id>>",',
	'  "size": "task",',
	'  "flow": "код" for work that changes a repository, or "операции без git" for work that does not (copy exactly),',
	'  "contract": {',
	'    "goal": "<one paragraph: the end state>",',
	'    "criteria": [{"id":"c1","text":"<checkable statement>","priority":"must|want","check":{"kind":"command|inspect|owner","how":"<how it is verified on the real system>"}}],',
	'    "gates": [{"kind":"deploy|send|spend|delete|other","note":"<what a person does>"}],',
	'    "assumptions": ["<decision made for the owner>"],',
	'    "outOfScope": ["<what not to do>"],',
	'    "runbook": "<how to run and check in this project>" or null',
	"  },",
	'  "proposedCriteria": [],',
	'  "risks": [{"risk":"<why this may fail>","handledBy":"<criterion id, or gate, assumption, outOfScope>"}]',
	"}",
];

// The strong model: one proposal for one unfinished source. `problems` is set on the retry.
export const proposalPrompt = (input: {
	source: Source;
	triage: TriageItem;
	context: string;
	choices: readonly ProjectChoice[];
	problems?: readonly string[];
}) =>
	[
		"You are proposing how to finish unfinished agent work in Gaffer (a task board where an agent carries out each task and an evaluator checks it against a contract of criteria).",
		...RULES,
		"",
		"Answer schema:",
		"```json",
		'{"ref":"<ref>","summary":"<in Russian: where it stopped, and what is left>","plan":["<3 to 7 concrete steps>"],"project":"<prefix from the project list, or null>",',
		...BRIEF_SHAPE,
		"}",
		"```",
		"- summary: write it in Russian, plain words, its first sentence a short answer to «Взять в работу?» (the owner reads that sentence on the board); the other free-text values stay in English.",
		"- At least one criterion is a must; wants are reported but never block done. Every criterion has a way to verify it.",
		"- Give the brief's four IDEF0 parts: description (inputs), at least one of outOfScope, gates or assumptions (controls), criteria (outputs), and a runbook or a command/inspect criterion (mechanisms).",
		"- Every risk is handled by a criterion id that exists, or by gate, assumption or outOfScope when the contract has such an entry.",
		"- Irreversible actions (deploys, sending messages to people, spending money, deleting data) are gates, never steps.",
		input.choices.length > 1
			? `- project: pick the prefix of the Gaffer project this belongs to from: ${input.choices.map((item) => `${item.prefix} (${item.name})`).join(", ")}.`
			: "- project: null.",
		...(input.problems && input.problems.length > 0
			? [
					"",
					"Your previous answer was refused. Fix these and answer again:",
					...input.problems.map((problem) => `- ${problem}`),
				]
			: []),
		"",
		"The work, with the first assessment:",
		"```json",
		JSON.stringify(
			{
				...packetOf(input.source),
				outputTail: input.context,
				firstAssessment: {
					verdict: input.triage.verdict,
					stoppedAt: input.triage.stoppedAt,
					evidence: input.triage.evidence,
				},
				sourceThread: input.source.link,
			},
			null,
			1,
		),
		"```",
	].join("\n");
