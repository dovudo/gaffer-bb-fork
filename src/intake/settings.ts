import type { ModelChoice } from "../import/index.js";
import { parseModelList } from "../import/settings.js";

export const DEFAULT_INTAKE_MODELS: ModelChoice[] = [
	{ provider: "claude-code", model: "claude-opus-5-5" },
	{ provider: "codex", model: "gpt-6.1-sol" },
];

// The plugin setting of the interview (Settings → Installed plugins → Gaffer).
export const INTAKE_SETTINGS = {
	intakeModels: {
		type: "string",
		label: "Interview: models (New task)",
		description:
			"provider/model, one per line, in order of preference; the first available one is used. Needs a strong model.",
		experimental_multiline: true,
		default: DEFAULT_INTAKE_MODELS.map(
			(choice) => `${choice.provider}/${choice.model}`,
		).join("\n"),
	},
} as const;

export const intakeModels = (text: string | null | undefined) =>
	parseModelList(text, DEFAULT_INTAKE_MODELS);
