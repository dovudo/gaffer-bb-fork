import { keyInput } from "./inputs.js";
import { taskDetail } from "./schema-detail.js";

// The owner brief of the decision card (ADR 0069): write it again for the current stop.
export const briefContract = {
	briefAgain: { input: keyInput, output: taskDetail },
};
