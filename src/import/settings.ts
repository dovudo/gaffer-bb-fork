import { DEFAULT_DAYS, DEFAULT_MODELS, type ModelChoice } from "./types.js";

// One `provider/model` per line (or comma separated), in order of preference.
export const modelListText = (choices: readonly ModelChoice[]) =>
	choices.map((choice) => `${choice.provider}/${choice.model}`).join("\n");

export const parseModelList = (
	text: string | null | undefined,
	fallback: readonly ModelChoice[],
): ModelChoice[] => {
	const entries = (text ?? "")
		.split(/[\n,]/)
		.map((entry) => entry.trim())
		.filter(Boolean);
	const parsed = entries.flatMap((entry) => {
		const slash = entry.indexOf("/");

		if (slash <= 0 || slash === entry.length - 1) {
			return [];
		}

		return [
			{
				provider: entry.slice(0, slash).trim(),
				model: entry.slice(slash + 1).trim(),
			},
		];
	});

	return parsed.length > 0 ? parsed : [...fallback];
};

export const parseDays = (value: number | null | undefined) =>
	value !== null &&
	value !== undefined &&
	Number.isInteger(value) &&
	value >= 1 &&
	value <= 365
		? value
		: DEFAULT_DAYS;

// The plugin settings (Settings → Installed plugins → Gaffer, or bb plugin config gaffer-bb set …).
export const IMPORT_SETTINGS = {
	importCheapModels: {
		type: "string",
		label: "Unfinished-thread triage: cheap models (screening)",
		description:
			"provider/model, one per line, in order of preference; the first available one is used.",
		experimental_multiline: true,
		default: modelListText(DEFAULT_MODELS.cheap),
	},
	importStrongModels: {
		type: "string",
		label: "Unfinished-thread triage: strong models (analysis)",
		description:
			"provider/model, one per line, in order of preference; the first available one is used.",
		experimental_multiline: true,
		default: modelListText(DEFAULT_MODELS.strong),
	},
	importAnalystProject: {
		type: "string",
		label: "Unfinished-thread triage: project for analyst threads",
		description:
			"Prefix of the Gaffer project whose bb project the analyst threads belong to (they run on this machine in an empty plugin data directory); empty means the first configured project.",
		default: "",
	},
} as const;
