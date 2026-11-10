import { ttlCache } from "../project-health/index.js";
import type { BbProjectSource, BoardPorts } from "./types.js";

export const BB_PROJECTS_TTL_MS = 30_000;

export type BbProject = {
	id: string;
	name: string;
	sourcePath: string | null;
	hostId: string | null;
	hostName: string | null;
};

// The source the agent would use: the default one, else the first.
const sourceOf = (project: BbProjectSource) =>
	project.sources.find((item) => item.isDefault) ?? project.sources[0];

// The bb projects the user has, each with its source path and host, kept for 30 s (ADR 0058).
export const bbProjectLister = (ports: BoardPorts) => {
	const cached = ttlCache<BbProject[]>(BB_PROJECTS_TTL_MS, () =>
		(ports.now ?? Date.now)(),
	);

	return () =>
		cached("bb", async () => {
			if (!ports.bbProjects) {
				throw new Error("Gaffer: the list of bb projects is unavailable");
			}

			const names = ports.hostNames
				? await ports.hostNames().catch(() => new Map<string, string>())
				: new Map<string, string>();
			const listed = await ports.bbProjects().catch((error: unknown) => {
				throw new Error(
					`Gaffer: could not list bb projects: ${error instanceof Error ? error.message : String(error)}`,
				);
			});

			return listed.map((project) => {
				const source = sourceOf(project);

				return {
					id: project.id,
					name: project.name,
					sourcePath: source?.path ?? null,
					hostId: source?.hostId ?? null,
					hostName: source ? (names.get(source.hostId) ?? source.hostId) : null,
				};
			});
		});
};
