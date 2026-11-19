import { noSourceReason } from "../effects/index.js";
import { ttlCache } from "./cache.js";
import { isGone } from "./gone.js";
import { type Health, HealthState } from "./state.js";
import type { HealthDeps, HealthProject } from "./types.js";

export const HEALTH_TIMEOUT_MS = 3_000;
export const HEALTH_TTL_MS = 60_000;
export const HERMES_DETAIL =
	"Holds the cards of Hermes' review; it needs no bb project.";

type Found = { hosts: string[] } | { gone: true } | { error: string };

const hint = (prefix: string, bbProjectId: string) =>
	`bb project ${bbProjectId} no longer exists in bb. Relink ${prefix}: bb gaffer-bb project link --project ${prefix} --bb-project <proj_id>`;

// Project health: a project on the hermes flow needs no bb project (ADR 0071); else can bb read the linked bb project, and, when the project runs on a machine, does that
// bb project have a source there. One bb call per bb project id per minute; a bb that does not answer in
// time or fails any way but "404" gives `unknown`, never `bb_missing`.
export const projectHealth = (deps: HealthDeps) => {
	const timeoutMs = deps.timeoutMs ?? HEALTH_TIMEOUT_MS;
	const lookup = ttlCache<Found>(deps.ttlMs ?? HEALTH_TTL_MS, deps.now);

	const ask = async (bbProjectId: string): Promise<Found> => {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), timeoutMs);
		const silent = new Promise<never>((_, reject) => {
			controller.signal.addEventListener("abort", () =>
				reject(new Error(`bb did not answer within ${timeoutMs / 1000} s`)),
			);
		});

		try {
			const hosts = await Promise.race([
				deps.sourceHosts(bbProjectId, controller.signal),
				silent,
			]);

			return { hosts };
		} catch (error) {
			return isGone(error)
				? { gone: true }
				: { error: error instanceof Error ? error.message : String(error) };
		} finally {
			clearTimeout(timer);
		}
	};

	const of = async (project: HealthProject): Promise<Health> => {
		const { bbProjectId, prefix } = project;

		if (deps.hermes?.(project.id)) {
			return { state: HealthState.Hermes, detail: HERMES_DETAIL };
		}

		if (!bbProjectId) {
			return {
				state: HealthState.BbMissing,
				detail: `${prefix} is not linked to a bb project. Link it: bb gaffer-bb project link --project ${prefix} --bb-project <proj_id>`,
			};
		}

		const found = await lookup(bbProjectId, () => ask(bbProjectId));

		if ("gone" in found) {
			return {
				state: HealthState.BbMissing,
				detail: hint(prefix, bbProjectId),
			};
		}

		if ("error" in found) {
			return {
				state: HealthState.Unknown,
				detail: `could not check bb project ${bbProjectId}: ${found.error}`,
			};
		}

		const machineId = deps.machineOf(project.id);

		return machineId && !found.hosts.includes(machineId)
			? {
					state: HealthState.NoSourceOnMachine,
					detail: noSourceReason(prefix, machineId, bbProjectId),
				}
			: { state: HealthState.Ok, detail: null };
	};

	return { of };
};

export type ProjectHealth = ReturnType<typeof projectHealth>;
