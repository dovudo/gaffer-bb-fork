import { ZodError } from "zod";
import { flagIssue, issueText } from "../settings/index.js";

// The errors invalidSettings made, so callers can tell them from other failures.
const invalidErrors = new WeakSet<Error>();

export const isInvalidSettings = (error: unknown) =>
	error instanceof Error && invalidErrors.has(error);

const invalid = (prefix: string, detail: string, hint: string) => {
	const made = new Error(
		`settings of project ${prefix} are invalid: ${detail}; ${hint}`,
	);
	invalidErrors.add(made);

	return made;
};

// `settings of project <PREFIX> are invalid: <detail>; <hint>`. The detail names the
// `settings set` flag of a field issue (`--max-attempts: Too small: ...`), else the
// zod issue or `data is not valid JSON`. The hint names that flag, or only `--reset`
// when the row is not JSON, has unknown keys, or is not an object.
export const invalidSettings = (
	prefix: string,
	error: ZodError | SyntaxError,
): Error => {
	const reset = `run bb gaffer-bb settings set --project ${prefix} --reset`;

	if (!(error instanceof ZodError)) {
		return invalid(prefix, "data is not valid JSON", reset);
	}

	const field = flagIssue(error);
	const unknownKey = error.issues.some(
		(issue) => issue.code === "unrecognized_keys",
	);

	return field && !unknownKey
		? invalid(prefix, field.text, `${reset}, or set ${field.flag}`)
		: invalid(prefix, issueText(error), reset);
};

// Runs a parse or validation of stored settings; a JSON or zod failure becomes the
// project's invalid-settings error, anything else passes through unchanged.
export const checkedSettings = <Value = unknown>(
	prefix: string,
	work: () => Value,
) => {
	try {
		return work();
	} catch (error) {
		if (error instanceof ZodError || error instanceof SyntaxError) {
			throw invalidSettings(prefix, error);
		}

		throw error;
	}
};
