// Whether a card waits on a person: the server marks the row from the stage of the task's own pinned spec
// (`attention`, src/spec/roles.ts), so every flow's stage names count, ops `check` included; a task whose
// effect threw waits on a person in whatever stage it stopped (src/engine/failed.ts). The "Needs you" lane
// holds the stages whose role is Attention (src/ui/lanes.ts) and the counter is needsYouCount.
export const needsYou = (row: { attention: boolean; effectError?: unknown }) =>
	Boolean(row.effectError) || row.attention;
