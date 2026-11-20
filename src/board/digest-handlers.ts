import type { DigestService } from "../digest/index.js";
import type { BoardPorts } from "./types.js";

const need = (ports: BoardPorts): DigestService => {
	if (!ports.digest) {
		throw new Error("Gaffer: сводка недоступна");
	}

	return ports.digest;
};

export const digestHandlers = (ports: BoardPorts) => ({
	digestGet: async () => need(ports).view(),
	digestSeen: async () => {
		await need(ports).seen();

		return { ok: true as const };
	},
});
