import { BlockKind } from "../../src/blocks/index.js";
import type { FlowSpec } from "../../src/spec/index.js";
import { actionsPlus } from "./spec-helpers.js";

// The skill's example edit, mirroring SECURITY_SPEC: a stage `security_review` (approve, rework,
// cancel) with a `Security review` column (icon shield), reached from review by the effect
// `securityReview` = goto security_review. Effect names allow no underscore; stage ids do.
export const securityReviewEdit = (spec: FlowSpec): FlowSpec => ({
	...spec,
	stages: {
		...spec.stages,
		review: {
			...spec.stages.review,
			actions: actionsPlus(spec, "review", "securityReview"),
		},
		security_review: { actions: ["approve", "rework", "cancel"] },
	},
	effects: {
		...spec.effects,
		securityReview: {
			block: BlockKind.Goto,
			params: { stage: "security_review" },
			label: "Security review",
		},
	},
	columns: [
		...spec.columns,
		{ stage: "security_review", title: "Security review", icon: "shield" },
	],
});
