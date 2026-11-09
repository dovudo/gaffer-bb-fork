import type { ExecResult } from "../git/index.js";

const MISSING = /ENOENT|command not found|not found: gh|No such file/i;
const AUTH =
	/gh auth login|not logged in|authentication required|requires authentication|bad credentials|HTTP 401|GH_TOKEN|GITHUB_TOKEN/i;
const REJECTED = /rejected|non-fast-forward|failed to push|protected branch/i;
const MAX_TAIL = 400;

export const tailOf = (output: string) => {
	const text = output.trim();

	return text.length > MAX_TAIL ? `...${text.slice(-MAX_TAIL)}` : text;
};

// Why a `gh` call failed, in words that say what to do on the project's machine.
export const ghFailure = (what: string, result: ExecResult): string => {
	if (result.code === 127 || MISSING.test(result.output)) {
		return "gh is not installed on the project machine: install the GitHub CLI (https://cli.github.com) and run gh auth login";
	}

	if (AUTH.test(result.output)) {
		return "gh is not authorized on the project machine: run gh auth login (or set GH_TOKEN)";
	}

	return `${what} failed: ${tailOf(result.output) || `code ${result.code}`}`;
};

// Why `git push` failed.
export const pushFailure = (remote: string, result: ExecResult): string =>
	REJECTED.test(result.output)
		? `push to ${remote} rejected: ${tailOf(result.output)}`
		: `push to ${remote} failed: ${tailOf(result.output) || `code ${result.code}`}`;
