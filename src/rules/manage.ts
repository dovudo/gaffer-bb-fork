import { GLOBAL_SCOPE, type Rule, type Store } from "../store/index.js";
import { MAX_RULE_TEXT } from "../ui/index.js";

// The owner's wording, checked at the boundary (CLI, RPC): one or two plain sentences.
export const cleanRuleText = (text: string) => {
	const clean = text.trim().replace(/\s+/g, " ");

	if (clean === "") {
		throw new Error("Gaffer: текст правила пуст");
	}

	if (clean.length > MAX_RULE_TEXT) {
		throw new Error(
			`Gaffer: правило длиннее ${MAX_RULE_TEXT} знаков; скажите его короче`,
		);
	}

	return clean;
};

export type RuleInput = {
	text: string;
	// Null for all projects.
	projectId: string | null;
	prefer?: string | undefined;
	sourceTask?: string | null | undefined;
};

// Saves a rule; nothing is saved without the owner asking for it (ADR 0077).
export const saveRule = (
	store: Pick<Store, "addRule" | "getProject">,
	input: RuleInput,
	now: number,
): Rule => {
	if (input.projectId !== null && !store.getProject(input.projectId)) {
		throw new Error("Gaffer: такого проекта нет");
	}

	return store.addRule({
		scope: input.projectId ?? GLOBAL_SCOPE,
		text: cleanRuleText(input.text),
		prefer: (input.prefer ?? "").trim().slice(0, 60),
		sourceTask: input.sourceTask ?? null,
		sourceAt: input.sourceTask ? now : null,
		at: now,
	});
};

export const requireRule = (store: Pick<Store, "getRule">, id: number) => {
	const rule = store.getRule(id);

	if (!rule) {
		throw new Error(`Gaffer: правила №${id} нет`);
	}

	return rule;
};
