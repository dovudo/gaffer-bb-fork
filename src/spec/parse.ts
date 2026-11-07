import type { z } from "zod";
import { checkSpec } from "./check.js";
import { formatIssue } from "./format.js";
import { protoIssues } from "./proto.js";
import { flowSpec } from "./schema.js";
import type { Issue, ParseResult } from "./types.js";

// A bad record key: zod's "Invalid key in record" hides the key rule's issues.
const shapeIssues = (issue: z.core.$ZodIssue): Issue[] =>
	issue.code === "invalid_key"
		? issue.issues.map((keyIssue) => ({
				path: issue.path,
				message: keyIssue.message,
			}))
		: [{ path: issue.path, message: issue.message }];

const lines = (issues: Issue[]): string[] =>
	issues.map((issue) => formatIssue(issue.path, issue.message));

// Cross-references are checked only once the shape is valid.
export const parseFlowSpec = (input: unknown): ParseResult => {
	const parsed = flowSpec.safeParse(input);
	const shape = [
		...protoIssues(input),
		...(parsed.success ? [] : parsed.error.issues.flatMap(shapeIssues)),
	];

	if (!parsed.success || shape.length > 0) {
		return { issues: lines(shape) };
	}

	const issues = checkSpec(parsed.data);

	return issues.length > 0 ? { issues: lines(issues) } : { spec: parsed.data };
};
