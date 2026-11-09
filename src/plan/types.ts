import type { z } from "zod";
import type { plan, planRecord, planTask } from "./schema.js";

// What kind of work a planned task is; advisory, the project's flow decides how it runs.
export enum PlanFlow {
	Code = "код",
	Ops = "операции без git",
}

// Where an epic's plan is: being written, waiting for a person, created as tasks, or over.
export enum PlanStatus {
	Planning = "planning",
	Review = "review",
	Approved = "approved",
	Finished = "finished",
	Failed = "failed",
}

export type PlanTask = z.infer<typeof planTask>;
export type Plan = z.infer<typeof plan>;
export type PlanRecord = z.infer<typeof planRecord>;

// A problem list from validation; every line names the task it is about.
export type Checked =
	| { ok: true; plan: Plan }
	| { ok: false; errors: string[] };

export const AUTHOR = "Планировщик";
