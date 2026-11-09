import { homedir } from "node:os";
import { experimental_defineHostEntry } from "@get-bb/plugin-sdk/host";
import { hostContract } from "./src/remote/contract.js";
import { hostExists, hostRun } from "./src/remote/host-run.js";

// Gaffer's part on a connected machine: runs git, checks and custom effects of a project that lives there.
export default experimental_defineHostEntry({
	contract: hostContract,
	handlers: {
		run: (input, context) => hostRun(input, context.signal),
		exists: async ({ path }) => ({ exists: await hostExists(path) }),
		ping: async () => ({
			platform: process.platform,
			node: process.version,
			execPath: process.execPath,
			home: homedir(),
		}),
	},
});
