import { createHash } from "node:crypto";
import type { FocusAsk } from "../ui/index.js";

// The id of one wait: the task's key and a digest of what is asked of the owner, so `decide --id` refuses once
// the question or its options changed.
export const waitId = (key: string, section: string, ask: FocusAsk | null) => {
	const asked = JSON.stringify([
		section,
		ask?.question ?? "",
		ask?.choices.map((choice) => [choice.label, choice.confirm, choice.text]) ??
			[],
	]);

	return `${key}:${createHash("sha256").update(asked).digest("hex").slice(0, 12)}`;
};
