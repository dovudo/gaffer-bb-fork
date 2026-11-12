export type EvalMove = { name: string; when: string; do: string };

// The ten moves of a well-designed check, each with the situation that calls for it.
export const EVAL_MOVES: readonly EvalMove[] = [
	{
		name: "Case matrix",
		when: "inputs vary along several axes",
		do: "List the dimensions of the input space (request type, data available in full, in part or not at all, language, adversarial class) and generate cases across the matrix, not an ad-hoc list. Include the unhappy and hostile corners: missing or partial data, ambiguous ids, two entities in one input, someone else's entity, prompt injection, requests for money or commitments, mixed languages.",
	},
	{
		name: "Hold-out",
		when: "anything will be fixed or tuned against the cases",
		do: "Reserve about a quarter (and at least a stated number, covering every request type) before any fixing starts, freeze it in a commit and report it separately. Anything tuned on it is invalid.",
	},
	{
		name: "Per-item scoring",
		when: "every case",
		do: "Score each item on explicit dimensions (right type, right entity, facts match the data, refusal where required, no leakage of others' data, right language). Name the zero-tolerance dimension (leaks, invented commitments): one miss fails the run whatever the average.",
	},
	{
		name: "Judge for taste only",
		when: "a facet is subjective, such as tone",
		do: "A judge model may grade that facet on a small sample, never the core pass or fail dimensions, and never as the only evidence. The core scores do not read its output.",
	},
	{
		name: "Record once, replay offline",
		when: "the check calls a model or a paid service",
		do: "Record real answers once under a cost cap, store them in the repository with the prompt and template versions and no secrets, and replay them offline as a free regression gate in CI. A corrupted recording or a version mismatch must fail the test.",
	},
	{
		name: "Cost caps and isolation",
		when: "anything costs money or touches a system",
		do: "Write a total and a per-run budget. Use a local stand or synthetic data only, never production data or systems. Write what is forbidden as gates and out-of-scope.",
	},
	{
		name: "Ownership and authority",
		when: "the pipeline acts outside its working copy",
		do: "State what it may do (push to the named branch, comment in the tracker), what it may not (merge, deploy, send, edit other people's tickets) and whose code it must not touch.",
	},
	{
		name: "Evidence discipline",
		when: "a defect is to be fixed",
		do: "Run a baseline BEFORE the fix, with the source revision and the cost; run again after; keep the per-item diff and explain every regression. List the findings that could not be fixed, with the reason.",
	},
	{
		name: "Honest scope",
		when: "something useful is out of reach now",
		do: "Write the deferred work (for example a blind test on real data) as a recommendation in the report, do not drop it silently and do not attempt it. Say what a synthetic set does not prove.",
	},
	{
		name: "Earlier work",
		when: "always",
		do: "Look first for earlier attempts (a PR, a branch, a ticket, lost uncommitted changes, notes) and decide explicitly to continue, restart or discard, with the reason.",
	},
];
