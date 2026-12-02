import { createHash } from "node:crypto";

// The name of a detached run: what it is for and which command, and the stage visit it belongs to, so a re-run by
// the owner (a new visit) starts afresh while a re-run after a lost link or a restart (the same visit) attaches.
export const runName = (input: {
	taskKey: string;
	step: string;
	command: string;
	visit: number;
}) => {
	const hash = createHash("sha256")
		.update(input.command)
		.digest("hex")
		.slice(0, 8);
	const safe = `${input.taskKey}.${input.step}`.replace(
		/[^A-Za-z0-9._-]/g,
		"_",
	);

	return `${safe}.${hash}.v${input.visit}`;
};
