// Ported from gaffer-stack/review/ai-review.mjs: the reviewer's reply format and the docs-only skip.

export type Verdict = "PASS" | "FAIL";

// Kept short enough for the steer text the builder gets back (data.reason).
export const FINDINGS_LIMIT = 380;

export const DOCS_ONLY_PATTERNS = [
	"\\.(md|mdx|txt|rst)$",
	"^docs/",
	"^LICENSE",
	"^\\.gitignore$",
];

// The verdict is the last `VERDICT: PASS|FAIL` line; everything before it is the findings.
export const parseVerdict = (
	text: string,
): { verdict: Verdict; findings: string } | null => {
	const matches = [
		...String(text).matchAll(/^[ \t>*_`]*VERDICT:\s*(PASS|FAIL)\b/gim),
	];
	const last = matches.at(-1);

	if (!last || last.index === undefined) {
		return null;
	}

	return {
		verdict: (last[1] ?? "").toUpperCase() === "PASS" ? "PASS" : "FAIL",
		findings: text.slice(0, last.index).trim(),
	};
};

// The reviewer's `SUMMARY:` line, split from the findings that follow it.
export const parseSummary = (
	text: string,
): { summary: string; rest: string } => {
	const match = /^[ \t>*_`]*SUMMARY:[*_`]*[ \t]*(.+)$/im.exec(text);

	if (!match) {
		return { summary: "", rest: text.trim() };
	}

	const rest =
		`${text.slice(0, match.index)}${text.slice(match.index + match[0].length)}`.trim();

	return {
		summary: (match[1] ?? "")
			.replace(/[*_`]+$/, "")
			.trim()
			.slice(0, 400),
		rest,
	};
};

// True when every changed path matches a docs-only pattern. No changed paths is not docs-only.
export const isDocsOnly = (files: string[], patterns: string[]) => {
	const regexes = patterns.map((pattern) => new RegExp(pattern));

	return (
		files.length > 0 &&
		files.every((file) => regexes.some((regex) => regex.test(file)))
	);
};

// Bullets joined with ` | `, else the text on one line; cut to `limit` code units with an ellipsis.
export const compactFindings = (findings: string, limit = FINDINGS_LIMIT) => {
	const bullets = findings
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => /^([-*•]|\d+[.)])\s+/.test(line))
		.map((line) => line.replace(/^([-*•]|\d+[.)])\s+/, ""));
	const flat = (
		bullets.length > 0 ? bullets.join(" | ") : findings.replace(/\s+/g, " ")
	).trim();

	return flat.length <= limit ? flat : `${flat.slice(0, limit - 1)}…`;
};

// Whether a pattern list compiles; flow params are checked with it before a task runs.
export const validPattern = (pattern: string) => {
	try {
		new RegExp(pattern);

		return true;
	} catch {
		return false;
	}
};
