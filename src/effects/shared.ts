import type { Result } from "gaffer";
import { type BoardData, StageName } from "../flow/index.js";
import type { Ports } from "./ports.js";

export const goTo = (stage: string): Result<BoardData> => ({ goto: stage });

// Park the task for a person, with the reason shown in its rail.
export const needsHuman = (reason: string): Result<BoardData> => ({
	data: (latest) => ({ ...latest, reason }),
	goto: StageName.NeedsHuman,
});

export const note = (ports: Ports, taskId: string, body: string) => {
	ports.comment(taskId, `Gaffer: ${body}`);
};
