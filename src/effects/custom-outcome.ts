import type { ScriptResult, Tail } from "../script/index.js";
import { needsHuman } from "./shared.js";
import type { CustomOutcome, CustomParams } from "./types.js";

// The last 500 code points of stderr when it has text, else of stdout; tails are clean already.
export const excerptOf = (stdout: Tail, stderr: Tail): string => {
	const text = (stderr.text.trim() ? stderr.text : stdout.text).trim();

	return [...text].slice(-500).join("");
};

const causeOf = (code: number | null, signal: string | null) => {
	if (signal !== null) {
		return `killed by ${signal}`;
	}

	return code === null ? "exit unknown" : `exit ${code}`;
};

const parked = (body: string): CustomOutcome => ({
	body,
	result: needsHuman(body),
});

// First match wins: not started, timed out, exit 0, then signal, code, unknown (ADR 0033).
export const customOutcome = (
	subject: string,
	params: CustomParams,
	result: ScriptResult,
): CustomOutcome => {
	const failed = `custom ${subject} failed`;

	if (!result.started) {
		return parked(`${failed}: ${result.error}`);
	}

	if (result.timedOut) {
		return parked(`${failed}: timed out after ${params.timeoutSeconds}s`);
	}

	if (result.code === 0) {
		return {
			body: `custom ${subject} passed`,
			result: {
				data: (latest) => ({ ...latest, reason: null }),
				goto: params.pass,
			},
		};
	}

	const excerpt = excerptOf(result.stdout, result.stderr);
	const body = `${failed}: ${causeOf(result.code, result.signal)}${excerpt ? `: ${excerpt}` : ""}`;
	const { fail } = params;

	return fail
		? {
				body,
				result: { data: (latest) => ({ ...latest, reason: body }), goto: fail },
			}
		: parked(body);
};
