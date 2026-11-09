import type { ModelChoice } from "./types.js";

// What bb says a provider can run right now (bb provider models <provider>).
export type ProviderModels = {
	// The provider is listed and available.
	available: boolean;
	// bb could not load the models (auth_required, missing_executable, ...).
	loadError: string | null;
	models: string[];
};

export type Catalog = (provider: string) => Promise<ProviderModels>;

export type Picked =
	| { ok: true; choice: ModelChoice; skipped: string[] }
	| { ok: false; error: string };

// The first choice whose provider is available, loads its models and lists the model.
export const pickModel = async (
	choices: readonly ModelChoice[],
	catalog: Catalog,
): Promise<Picked> => {
	const skipped: string[] = [];
	const seen = new Map<string, ProviderModels>();

	for (const choice of choices) {
		const name = `${choice.provider}/${choice.model}`;
		let info = seen.get(choice.provider);

		if (!info) {
			info = await catalog(choice.provider).catch(
				(error: unknown): ProviderModels => ({
					available: false,
					loadError: error instanceof Error ? error.message : String(error),
					models: [],
				}),
			);
			seen.set(choice.provider, info);
		}

		if (!info.available) {
			skipped.push(`${name}: provider not available`);
		} else if (info.loadError) {
			skipped.push(`${name}: ${info.loadError}`);
		} else if (!info.models.includes(choice.model)) {
			skipped.push(`${name}: model not offered`);
		} else {
			return { ok: true, choice, skipped };
		}
	}

	return {
		ok: false,
		error:
			choices.length === 0
				? "no models configured"
				: `none of the models is available: ${skipped.join("; ")}`,
	};
};
