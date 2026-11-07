import type { Result } from "gaffer";
import { type BoardData, StageName } from "../flow/index.js";
import type { PinnedSpec } from "./types.js";

// A data transform of the pinned effect never drops the pin.
export const keepPin = (result: Result<BoardData>): Result<BoardData> => {
	const { data: change, ...rest } = result;

	if (!change) {
		return result;
	}

	return {
		...rest,
		data: (latest) => ({
			...change(latest),
			...(Object.hasOwn(latest, "flowVersionId")
				? { flowVersionId: latest.flowVersionId }
				: {}),
		}),
	};
};

// A registered name the pinned spec lacks parks the task for a person.
export const missingEffect = (
	effectName: string,
	read: PinnedSpec,
): Result<BoardData> => {
	const reason = `effect ${effectName} is not in flow version ${read.version ?? "built-in"}`;

	return {
		data: (latest) => ({ ...latest, reason }),
		goto: StageName.NeedsHuman,
	};
};
