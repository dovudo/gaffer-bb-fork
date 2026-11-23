// Whether a card waits on a person: the server marks the row from the stage of the task's own pinned spec
// (`attention`, src/spec/roles.ts), so every flow's stage names count, ops `check` included; a task whose
// effect threw waits on a person in whatever stage it stopped (src/engine/failed.ts). The "Needs you" lane
// holds the stages whose role is Attention (src/ui/lanes.ts) and the counter is needsYouCount.
// A task with a triage proposal waiting waits on a person in whatever stage it is (ADR 0063). A finished result
// the owner accepts or sends back (`review`, the Review lane, ADR 0082) is not counted here.
export const needsYou = (row: {
	attention: boolean;
	effectError?: unknown;
	proposal?: unknown;
	review?: unknown;
}) =>
	Boolean(row.effectError) ||
	Boolean(row.proposal) ||
	(row.attention && row.review === undefined);

// Whether a card shows a finished result for the owner's verdict (the Review lane): never one that waits on the
// owner for another reason (needsYou).
export const inReview = (row: {
	attention: boolean;
	effectError?: unknown;
	proposal?: unknown;
	review?: unknown;
}) => row.review !== undefined && !needsYou(row);
