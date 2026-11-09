import type { BbPluginApi } from "@get-bb/plugin-sdk";
import type { ProviderModels } from "./types.js";

// What bb says a provider can run right now (bb provider models <provider>); shared by the import and the
// AI review, which both pick the first available model of an ordered list.
export const bbCatalog =
	(bb: BbPluginApi) =>
	async (provider: string): Promise<ProviderModels> => {
		const listed = (await bb.sdk.providers.list()).find(
			(item) => item.id === provider,
		);

		if (!listed?.available) {
			return { available: false, loadError: null, models: [] };
		}

		const options = await bb.sdk.providers.models({ providerId: provider });

		return {
			available: true,
			loadError: options.modelLoadError
				? `${options.modelLoadError.code}${options.modelLoadError.detail ? ` (${options.modelLoadError.detail})` : ""}`
				: null,
			models: options.models.flatMap((model) => [model.id, model.model]),
		};
	};
