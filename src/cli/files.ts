import type { BbPluginApi } from "@get-bb/plugin-sdk";
import type { CliDeps } from "./types.js";

// Reads on the machine that runs the invoking thread, else on the server's.
export const bbReadFile =
	(bb: BbPluginApi): CliDeps["readFile"] =>
	async (path, threadId) => {
		const thread = threadId ? await bb.sdk.threads.get({ threadId }) : null;
		const environment = thread?.environmentId
			? await bb.sdk.environments.get({ environmentId: thread.environmentId })
			: null;
		const file = await bb.sdk.files.read({
			...(environment ? { hostId: environment.hostId } : {}),
			path,
		});

		if (file.contentEncoding !== "utf8") {
			throw new Error("file is not UTF-8 text");
		}

		return file.content;
	};
