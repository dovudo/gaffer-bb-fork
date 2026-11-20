import { connectionLost } from "../effects/index.js";
import type { HostCall } from "../remote/index.js";
import type { LinkLog } from "./links.js";

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// The host calls with every lost connection counted per machine; an abort is not a lost connection.
export const countedHostCall = (host: HostCall, log: LinkLog): HostCall => {
	const note = (hostId: string, error: unknown, aborted: boolean) => {
		const message = messageOf(error);

		if (!aborted && connectionLost(message)) {
			log.record(hostId, message);
		}
	};

	return {
		run: async (input, options) => {
			try {
				return await host.run(input, options);
			} catch (error) {
				note(options.hostId, error, options.signal?.aborted === true);
				throw error;
			}
		},
		exists: async (path, hostId) => {
			try {
				return await host.exists(path, hostId);
			} catch (error) {
				note(hostId, error, false);
				throw error;
			}
		},
	};
};
