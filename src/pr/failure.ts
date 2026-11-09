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
		return "gh не найден на машине проекта: установите GitHub CLI (https://cli.github.com) и выполните gh auth login";
	}

	if (AUTH.test(result.output)) {
		return "gh не авторизован на машине проекта: выполните gh auth login (или задайте GH_TOKEN)";
	}

	return `${what} не удался: ${tailOf(result.output) || `код ${result.code}`}`;
};

// Why `git push` failed.
export const pushFailure = (remote: string, result: ExecResult): string =>
	REJECTED.test(result.output)
		? `push в ${remote} отклонён: ${tailOf(result.output)}`
		: `push в ${remote} не удался: ${tailOf(result.output) || `код ${result.code}`}`;
