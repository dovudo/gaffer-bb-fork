import { GLOBAL_SCOPE, type Project, type Rule } from "../store/index.js";
import { ALL_PROJECTS, ruleNumber } from "../ui/index.js";

const day = (at: number) => new Date(at).toISOString().slice(0, 10);

const line = (rule: Rule) => {
	const facts = [
		rule.enabled ? "вкл." : "выкл.",
		`применено ${rule.uses}`,
		`неверно ${rule.wrong}`,
		rule.sourceTask
			? `из ${rule.sourceTask}${rule.sourceAt === null ? "" : `, ${day(rule.sourceAt)}`}`
			: "вручную",
	];

	return `- ${ruleNumber(rule.id)} ${rule.text} _(${facts.join("; ")})_`;
};

const scopeTitle = (scope: string, projects: readonly Project[]) => {
	const project = projects.find((item) => item.id === scope);

	return project
		? `Проект ${project.prefix} — ${project.name}`
		: `Проект ${scope} (удалён)`;
};

// The rules as one readable file (ADR 0077): global ones first, then each project's.
export const rulesMarkdown = (
	rules: readonly Rule[],
	projects: readonly Project[],
) => {
	const scopes = [
		GLOBAL_SCOPE,
		...new Set(
			rules.map((rule) => rule.scope).filter((scope) => scope !== GLOBAL_SCOPE),
		),
	];
	const parts = scopes.flatMap((scope) => {
		const own = rules.filter((rule) => rule.scope === scope);

		return own.length === 0 && scope !== GLOBAL_SCOPE
			? []
			: [
					"",
					`## ${scope === GLOBAL_SCOPE ? ALL_PROJECTS : scopeTitle(scope, projects)}`,
					"",
					...(own.length === 0 ? ["Нет правил."] : own.map(line)),
				];
	});

	return ["# Правила Gaffer", ...parts, ""].join("\n");
};
