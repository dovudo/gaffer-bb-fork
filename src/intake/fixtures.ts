import { draftOf } from "../contract/fixtures.js";
import { PlanFlow } from "../plan/types.js";
import { BriefSize } from "./types.js";

// A valid brief as the model's tool call carries it (ids written, none omitted); tests change a copy.
export const briefInput = () => ({
	title: "Daily report to the team",
	description:
		"Send the usage report to the team every morning. The owner chose 09:00 UTC.",
	size: BriefSize.Task,
	flow: PlanFlow.Code,
	contract: draftOf(),
	proposedCriteria: ["c2"],
	risks: [
		{ risk: "The report is sent to the wrong channel", handledBy: "gate" },
		{ risk: "The job runs in another timezone", handledBy: "assumption" },
		{ risk: "The dry run passes but the real run fails", handledBy: "c2" },
	],
	questionsAsked: 3,
});

export const questionInput = () => ({
	question: "Where should the report go?",
	options: [
		{ label: "Slack channel", consequence: "needs a webhook; fastest" },
		{ label: "Email", consequence: "needs SMTP settings" },
	],
	allowFreeText: true,
});
