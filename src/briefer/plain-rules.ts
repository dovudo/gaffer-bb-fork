// What owner-facing text of a brief may not hold (ADR 0069): each rule finds the offending piece and says
// where it belongs. JS `\b` and `\w` are ASCII only, so Russian words never match the Latin rules.
export type PlainRule = { name: string; pattern: RegExp; fix: string };

const MOVE = "move it to details";

// Brand names written in camel case that a person reads as words.
export const BRANDS: ReadonlySet<string> = new Set([
	"GitHub",
	"GitLab",
	"OpenAI",
	"OpenRouter",
	"PostgreSQL",
	"YouTube",
	"LinkedIn",
	"WhatsApp",
	"JavaScript",
	"TypeScript",
	"macOS",
	"iOS",
	"iPhone",
]);

export const PLAIN_RULES: readonly PlainRule[] = [
	{ name: "text in backticks", pattern: /`[^`]*`?/g, fix: MOVE },
	{
		name: "a file path",
		pattern: /[~.\w-]*[A-Za-z][\w.-]*\/[\w./-]+/g,
		fix: MOVE,
	},
	{
		name: "a file name",
		pattern:
			/\b[\w-]+\.(?:ts|tsx|js|mjs|cjs|json|md|py|sql|ya?ml|sh|css|html|toml|lock|txt|csv|env)\b/gi,
		fix: MOVE,
	},
	{
		name: "a dotted name",
		pattern: /\b[A-Za-z_]\w*\.[A-Za-z_]\w*(?:\.\w+)*\b/g,
		fix: MOVE,
	},
	{
		name: "a snake_case identifier",
		pattern: /\b[A-Za-z0-9]+_[A-Za-z0-9_]+\b/g,
		fix: MOVE,
	},
	{
		name: "a camelCase identifier",
		pattern: /\b(?:[a-z]+[A-Z]|[A-Z][a-z0-9]+[A-Z])[A-Za-z0-9]*\b/g,
		fix: MOVE,
	},
	{
		name: "a commit hash",
		pattern: /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/g,
		fix: MOVE,
	},
	{
		name: "a command flag",
		pattern: /(?<![\w-])--?[a-z][\w-]*/g,
		fix: MOVE,
	},
	{
		name: "English jargon",
		pattern:
			/\b(?:merged?|merging|rebased?|branch(?:es)?|commits?|worktrees?|deploy(?:ed|s)?|pipelines?|reviews?|reviewers?|features?|fix(?:es|ed)?|bugs?|builds?|push(?:ed)?|pull|repos?|repository|diffs?|stages?|flows?|rollbacks?|releases?|issues?|tickets?|backlog|checkout|refactor(?:ing)?|prompts?|threads?|tests?|main|prod|production|drafts?|tasks?|agents?|evaluator|owner)\b/gi,
		fix: "write the plain Russian word",
	},
	{
		name: "Russified jargon",
		pattern:
			/(?<!\p{L})(?:с?мерд?ж\p{L}*|(?:за)?коммит\p{L}*|(?:за)?пуш(?:ить|нуть|ил|ен\p{L}*)|(?:за)?деплой\p{L}*|пайплайн\p{L}*|фич(?:а|и|у|е|ей|ам|ами)|ворктри|бранч\p{L}*|ребейз\p{L}*|тикет\p{L}*|пул-?реквест\p{L}*|дифф(?:а|е|ы|ом)?|билд\p{L}*|фикс(?:ы|ом|ов)?)(?!\p{L})/giu,
		fix: "write the plain Russian word (слияние, изменение, ветка, выкладка, ...)",
	},
];

// A task key of this board or another tracker's id: ABC-12, TRA-413, DRV-004.
export const KEY_PATTERN = /\b[A-Z][A-Z0-9]{1,9}-\d+\b/g;

// A key of this board is allowed only with a few words about it right after: «TP-10 (разбор ошибок в письмах)».
export const DESCRIBED_AFTER = /^\s*(?:\(\s*\p{L}|«\s*\p{L}|[—–-]\s+\p{L})/u;
