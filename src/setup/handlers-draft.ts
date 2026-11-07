import { draftSpawn } from "./draft-spawn.js";
import { draftStatus } from "./draft-status.js";
import type { SetupPorts } from "./types.js";
import type {
	DescribeFlowInput,
	DescribeFlowResult,
	FlowDraft,
	FlowDraftInput,
} from "./types-rpc.js";

// describeFlow throws `Gaffer: <reason>` for every draftSpawn reason (project not found, the five local
// reasons, a missing path or host), else spawns the thread with title `<PREFIX> · describe flow`.
// flowDraft rejects with `Gaffer: project <id> not found` for an unknown project before reading the
// thread (ADR 0027).
export const draftHandlers = (ports: SetupPorts) => ({
	describeFlow: async (
		input: DescribeFlowInput,
	): Promise<DescribeFlowResult> => {
		const spawn = await draftSpawn(ports, input.trackerId, input.description);

		if ("reason" in spawn) {
			throw new Error(`Gaffer: ${spawn.reason}`);
		}

		const threadId = await ports.threads.spawn(spawn.input);

		return { threadId, path: spawn.input.worktreePath };
	},
	flowDraft: async (input: FlowDraftInput): Promise<FlowDraft> => {
		if (!ports.store.getProject(input.trackerId)) {
			throw new Error(`Gaffer: project ${input.trackerId} not found`);
		}

		return draftStatus(ports, input.trackerId, input.threadId);
	},
});
