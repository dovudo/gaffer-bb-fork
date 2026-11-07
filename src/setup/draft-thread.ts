import { type ThreadInfo, ThreadStatus } from "../threads/index.js";
import type { SetupPorts } from "./types.js";

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// The thread's info and reply, or the error a throwing get or output gave.
export const readThread = async (
	ports: SetupPorts,
	threadId: string,
): Promise<{ info: ThreadInfo; output: string | null } | { error: string }> => {
	try {
		const info = await ports.threads.get(threadId);
		const idle = info.status === ThreadStatus.Idle;
		const output = idle ? await ports.threads.output(threadId) : null;

		return { info, output };
	} catch (error) {
		return { error: messageOf(error) };
	}
};
