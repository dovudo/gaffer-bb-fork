import {
	cleanRuleText,
	markWrong,
	requireRule,
	rulesMarkdown,
	saveRule,
	type WrongChoice,
} from "../rules/index.js";
import { GLOBAL_SCOPE, type Rule } from "../store/index.js";
import type { RuleView } from "./contract-rules.js";
import type { BoardPorts } from "./types.js";

const viewOf = (ports: BoardPorts, rule: Rule): RuleView => {
	const project = ports.store.getProject(rule.scope);
	// A rule of a project that was deleted applies nowhere; it must not read as a rule of every project.
	const gone = {
		id: rule.scope,
		prefix: "удалённый проект",
		name: "удалённый проект",
	};

	return {
		id: rule.id,
		project:
			rule.scope === GLOBAL_SCOPE
				? null
				: project
					? { id: project.id, prefix: project.prefix, name: project.name }
					: gone,
		text: rule.text,
		prefer: rule.prefer,
		sourceTask: rule.sourceTask,
		sourceAt: rule.sourceAt,
		enabled: rule.enabled,
		uses: rule.uses,
		lastUsedAt: rule.lastUsedAt,
		wrong: rule.wrong,
	};
};

// The owner's rules over RPC (ADR 0077). Every write is the owner's own press; nothing is saved otherwise.
export const ruleHandlers = (ports: BoardPorts) => {
	const now = () => ports.now?.() ?? Date.now();
	const view = (id: number) => viewOf(ports, requireRule(ports.store, id));
	const written = (id: number) => {
		ports.changed();

		return view(id);
	};

	return {
		rulesList: async () =>
			ports.store.listRules().map((rule) => viewOf(ports, rule)),
		ruleAdd: async (input: {
			text: string;
			projectId: string | null;
			prefer?: string | undefined;
			sourceTask?: string | null | undefined;
		}) => written(saveRule(ports.store, input, now()).id),
		ruleEdit: async (input: { id: number; text: string }) => {
			requireRule(ports.store, input.id);
			ports.store.editRule(input.id, cleanRuleText(input.text), now());

			return written(input.id);
		},
		ruleEnable: async (input: { id: number; enabled: boolean }) => {
			requireRule(ports.store, input.id);
			ports.store.setRuleEnabled(input.id, input.enabled, now());

			return written(input.id);
		},
		ruleRemove: async (input: { id: number }) => {
			requireRule(ports.store, input.id);
			ports.store.removeRule(input.id);
			ports.changed();

			return { ok: true as const };
		},
		rulesExport: async () => ({
			markdown: rulesMarkdown(
				ports.store.listRules(),
				ports.store.listProjects(),
			),
		}),
		ruleWrong: async (input: {
			useId: number;
			choice: WrongChoice;
			text?: string | undefined;
		}) => {
			const done = markWrong(ports.store, input, now());

			ports.changed();

			return {
				rule: viewOf(ports, done.rule),
				autoDisabled: done.autoDisabled,
			};
		},
	};
};
