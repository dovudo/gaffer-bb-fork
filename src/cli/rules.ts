import { cliCommand } from "@get-bb/plugin-sdk";
import {
	cleanRuleText,
	requireRule,
	rulesMarkdown,
	saveRule,
} from "../rules/index.js";
import { GLOBAL_SCOPE, type Rule } from "../store/index.js";
import { fail, guarded } from "./errors.js";
import { reply, table } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { resolveProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

const ID = {
	name: "id",
	description: "Rule number, as `rules list` shows it",
	required: true,
} as const;

const TEXT_OPTION = {
	type: "string",
	placeholder: "text",
	description:
		"The rule in one or two plain sentences: the condition and what to do",
} as const;

const idOf = (text: string) => {
	const id = Number(text);

	return Number.isInteger(id) && id > 0
		? id
		: fail(`not a rule number: ${text}`, "invalid_rule");
};

const scopeOf = (deps: CliDeps, rule: Rule) =>
	rule.scope === GLOBAL_SCOPE
		? "all"
		: (deps.store.getProject(rule.scope)?.prefix ?? rule.scope);

// One rule changed by id: the change, then the rule as it reads now.
const change = (
	deps: CliDeps,
	summary: string,
	write: (id: number, text: string | undefined) => void,
	text = false,
) =>
	cliCommand({
		summary,
		positionals: [ID],
		options: { ...(text ? { text: TEXT_OPTION } : {}), json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const id = idOf(input.positionals.id);
				const value = "text" in input.options ? input.options.text : undefined;

				requireRule(deps.store, id);
				write(id, typeof value === "string" ? value : undefined);
				deps.changed();

				const rule = requireRule(deps.store, id);

				return reply(input.options.json, { rule }, `№${rule.id} ${rule.text}`);
			}),
	});

// The owner's rules (ADR 0077): read, written and exported by the owner; a rule is applied only through a brief.
export const ruleCommands = (deps: CliDeps) => ({
	"rules list": cliCommand({
		summary: "List the owner's rules",
		description:
			"Rules for all projects and per project. With --project, the rules a task of that project may be decided by.",
		options: { project: PROJECT_OPTION, json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const project = input.options.project
					? resolveProject(deps.store, input.options.project)
					: null;
				const rules = deps.store
					.listRules()
					.filter(
						(rule) =>
							!project ||
							rule.scope === GLOBAL_SCOPE ||
							rule.scope === project.id,
					);
				const text = table(
					["ID", "SCOPE", "ON", "USES", "WRONG", "FROM", "TEXT"],
					rules.map((rule) => [
						rule.id,
						scopeOf(deps, rule),
						rule.enabled ? "yes" : "no",
						rule.uses,
						rule.wrong,
						rule.sourceTask ?? "-",
						rule.text,
					]),
					"No rules.",
				);

				return reply(input.options.json, { rules }, text);
			}),
	}),
	"rules add": cliCommand({
		summary: "Add a rule",
		description:
			"Without --project the rule is for all projects. Gaffer never acts by a rule on a merge, a push, a budget, a cancel or delete, a change of a task's scope, or work whose checks failed.",
		options: {
			text: { ...TEXT_OPTION, required: true },
			project: PROJECT_OPTION,
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const project = input.options.project
					? resolveProject(deps.store, input.options.project)
					: null;
				const rule = saveRule(
					deps.store,
					{ text: input.options.text, projectId: project?.id ?? null },
					Date.now(),
				);

				deps.changed();

				return reply(input.options.json, { rule }, `№${rule.id} ${rule.text}`);
			}),
	}),
	"rules edit": change(
		deps,
		"Change a rule's text",
		(id, text) => {
			deps.store.editRule(id, cleanRuleText(text ?? ""), Date.now());
		},
		true,
	),
	"rules disable": change(deps, "Turn a rule off", (id) => {
		deps.store.setRuleEnabled(id, false, Date.now());
	}),
	"rules enable": change(deps, "Turn a rule on", (id) => {
		deps.store.setRuleEnabled(id, true, Date.now());
	}),
	"rules remove": cliCommand({
		summary: "Remove a rule",
		positionals: [ID],
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const id = idOf(input.positionals.id);

				requireRule(deps.store, id);
				deps.store.removeRule(id);
				deps.changed();

				return reply(input.options.json, { removed: id }, `Removed №${id}`);
			}),
	}),
	"rules export": cliCommand({
		summary: "Print the rules as one readable markdown file",
		options: {},
		run: () =>
			guarded(async () => ({
				exitCode: 0,
				stdout: rulesMarkdown(
					deps.store.listRules(),
					deps.store.listProjects(),
				),
			})),
	}),
});
