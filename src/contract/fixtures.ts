import {
	CheckKind,
	type Contract,
	CriterionStatus,
	GateKind,
	Priority,
} from "./types.js";

// A valid draft in the shape an owner writes; tests change a copy.
export const draftOf = () => ({
	goal: "Daily report is sent to the team at 09:00",
	criteria: [
		{
			id: "c1",
			text: "The report job is scheduled for 09:00",
			priority: Priority.Must,
			check: { kind: CheckKind.Inspect, how: "read the scheduler config" },
		},
		{
			id: "c2",
			text: "The report renders without errors",
			priority: Priority.Must,
			check: { kind: CheckKind.Command, how: "npm run report -- --dry" },
		},
	],
	gates: [{ kind: GateKind.Send, note: "the first real send to the team" }],
	assumptions: ["Timezone is UTC"],
	outOfScope: ["Changing the report layout"],
	runbook: null,
});

export const contractOf = (): Contract => ({
	...draftOf(),
	criteria: draftOf().criteria.map((item) => ({
		...item,
		status: CriterionStatus.Pending,
		evidence: null,
	})),
});
