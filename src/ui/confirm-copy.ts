import { CopyLang, Costly, SENTENCE } from "./confirm-texts.js";

export { CopyLang, Costly };

// What a confirmation shows: one sentence, the action's button and the button that closes it. A
// `destructive` action's button is red and the focus starts on the way out.
export interface ConfirmCopy {
	sentence: string;
	confirm: string;
	dismiss: string;
	destructive: boolean;
}

const DESTRUCTIVE: ReadonlySet<Costly> = new Set([
	Costly.Cancel,
	Costly.Delete,
	Costly.Retry,
	Costly.Rebuild,
	Costly.Revert,
]);

const CYRILLIC = /[А-Яа-яЁё]/;

// Russian when the label is, so the decision card's confirmations stay in its language.
export const copyLang = (label: string) =>
	CYRILLIC.test(label) ? CopyLang.Ru : CopyLang.En;

// Most specific first: a plan's approval merges nothing, "Mark merged" is not a merge, "Accept the branch as
// is" is an adopt.
const BY_LABEL: readonly [RegExp, Costly | null][] = [
	[/plan|план/i, null],
	[/mark(ed)? merged|already merged|уже вли/i, Costly.MarkMerged],
	[/as is|как есть|adopt/i, Costly.Adopt],
	[/revert|откат/i, Costly.Revert],
	[/delete|discard|remove|удал/i, Costly.Delete],
	[/cancel|отмен/i, Costly.Cancel],
	[/scratch|с нуля|redo/i, Costly.Retry],
	[/rebuild|пересоб/i, Costly.Rebuild],
	[/approve|одобр/i, Costly.Approve],
	[/accept|принять/i, Costly.Accept],
	[/merge|влить|слить/i, Costly.Merge],
];

const isCostly = (name: string): name is Costly =>
	Object.values<string>(Costly).includes(name);

// The kind of a costly action: its effect name when it is one, else read from its label; null when unknown.
export const costlyOf = (label: string, effect?: string): Costly | null => {
	if (effect !== undefined && isCostly(effect)) {
		return effect;
	}

	if (effect !== undefined && /plan/i.test(effect)) {
		return null;
	}

	return BY_LABEL.find(([pattern]) => pattern.test(label))?.[1] ?? null;
};

const FALLBACK: Readonly<Record<CopyLang, (label: string) => string>> = {
	[CopyLang.En]: (label) => `“${label}” runs at once and may not be undone.`,
	[CopyLang.Ru]: (label) =>
		`«${label}» выполняется сразу, и это может быть необратимо.`,
};

// The dismiss button: "Cancel", unless the action itself cancels the task, where "Cancel" would read as it.
const dismissOf = (lang: CopyLang, kind: Costly | null) => {
	if (kind === Costly.Cancel) {
		return lang === CopyLang.Ru ? "Оставить" : "Keep task";
	}

	return lang === CopyLang.Ru ? "Отмена" : "Cancel";
};

// The confirmation of `label`: `sentence` when the caller knows it, else the costly kind's sentence, else a
// plain warning; the confirm button repeats the label, which is a verb.
export const confirmCopy = (input: {
	label: string;
	effect?: string | undefined;
	sentence?: string | undefined;
}): ConfirmCopy => {
	const lang = copyLang(input.label);
	const kind = costlyOf(input.label, input.effect);

	return {
		sentence:
			input.sentence ??
			(kind === null ? FALLBACK[lang](input.label) : SENTENCE[lang][kind]),
		confirm: input.label,
		dismiss: dismissOf(lang, kind),
		destructive: kind !== null && DESTRUCTIVE.has(kind),
	};
};
