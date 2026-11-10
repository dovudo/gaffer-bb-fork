import type { BbPluginApi } from "@get-bb/plugin-sdk";
import type { BbProjectSource } from "../board/types.js";

// The bb projects the user has, trimmed to what Gaffer shows (ADR 0058).
export const bbProjectsOf =
	(bb: BbPluginApi) => async (): Promise<BbProjectSource[]> =>
		(await bb.sdk.projects.list()).map((project) => ({
			id: project.id,
			name: project.name,
			sources: project.sources.map((source) => ({
				hostId: source.hostId,
				path: source.path,
				isDefault: source.isDefault,
			})),
		}));
