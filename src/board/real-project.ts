import { namesAllTracker, PICK_PROJECT } from "./all-tracker.js";

// `handler` behind a guard: an input naming the virtual "all" tracker throws PICK_PROJECT before it runs.
export const realProject =
	<Input, Output>(handler: (input: Input) => Output) =>
	(input: Input): Output => {
		if (namesAllTracker(input)) {
			throw new Error(PICK_PROJECT);
		}

		return handler(input);
	};
