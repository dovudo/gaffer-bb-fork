import { ThreadStatus } from "../threads/index.js";
import { replyJson } from "./draft-read.js";
import { DraftState } from "./draft-state.js";
import { readThread } from "./draft-thread.js";
import { flowPreview } from "./preview.js";
import type { SetupPorts } from "./types.js";
import type { FlowDraft } from "./types-rpc.js";

// The DraftState mapping of ADR 0027 over ThreadStatus.Idle and ThreadStatus.Error; a throwing threads.get or
// threads.output is Failed with retry.
export const draftStatus = async (
	ports: SetupPorts,
	trackerId: string,
	threadId: string,
): Promise<FlowDraft> => {
	if (!ports.engine()) {
		return { state: DraftState.Running, idle: false };
	}

	const read = await readThread(ports, threadId);

	if ("error" in read) {
		return { state: DraftState.Failed, reason: read.error, retry: true };
	}

	const { info, output } = read;

	if (info.deleted || info.status === ThreadStatus.Error) {
		const reason = info.deleted
			? "the thread was deleted"
			: "the thread failed";

		return { state: DraftState.Failed, reason, retry: false };
	}

	if (info.status !== ThreadStatus.Idle) {
		return { state: DraftState.Running, idle: false };
	}

	if (output === null) {
		return { state: DraftState.Running, idle: true };
	}

	const reply = replyJson(output);

	if ("reason" in reply) {
		return { state: DraftState.Failed, reason: reply.reason, retry: true };
	}

	const preview = await flowPreview(ports, trackerId, reply.json);

	return { state: DraftState.Done, preview, draft: reply.json };
};
