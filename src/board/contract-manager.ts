import { z } from "zod";

const thread = z.object({ threadId: z.string(), note: z.string().nullable() });
const none = z.object({}).strict();

// The manager panel (src/manager): its one thread, opened (spawned the first time), replaced by a new session,
// or told the board now.
export const managerContract = {
	managerOpen: { input: none, output: thread },
	managerNew: { input: none, output: thread },
	managerRefresh: { input: none, output: thread },
};
