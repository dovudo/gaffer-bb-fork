import type { BbPluginApi } from "@get-bb/plugin-sdk";

// The bb project's default source, else its first one; null when it has none. engineHost's lambda,
// moved here so registerBoard's ports get it too (ADR 0027).
export const sourcePathOf =
	(bb: BbPluginApi) =>
	async (bbProjectId: string, signal: AbortSignal): Promise<string | null> => {
		const project = await bb.sdk.projects.get({
			projectId: bbProjectId,
			signal,
		});
		const source =
			project.sources.find((item) => item.isDefault) ?? project.sources[0];

		return source?.path ?? null;
	};
