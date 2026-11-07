import type { BbPluginApi } from "@get-bb/plugin-sdk";

// The preset's machine, else bb's primary host, else the first connected host.
export const resolveHostId = async (
	bb: BbPluginApi,
	machineId: string | null,
) => {
	const preset = machineId || null;
	const primary = preset ?? (await bb.sdk.system.config()).primaryHostId;

	if (primary) {
		return primary;
	}

	const hosts = await bb.sdk.hosts.list();

	return hosts.find((host) => host.status === "connected")?.id;
};
