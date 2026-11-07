import type { Context } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { note } from "./shared.js";

export type Run = Context<BoardData>;

// A durable comment: written once even if the effect replays.
export const say = (ports: Ports, run: Run, body: string) =>
	run.step(`note: ${body}`, async () => {
		note(ports, run.task.data.taskId, body);

		return true;
	});

export const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);
