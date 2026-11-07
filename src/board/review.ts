import type { Task } from "../store/index.js";
import { agentReport } from "./agent-report.js";
import { changedFiles } from "./changed-files.js";
import type { CoreTask } from "./engine-tasks.js";
import { markdownOf } from "./packet.js";
import type { TaskDetail } from "./schema-detail.js";
import type { BoardPorts } from "./types.js";

const TAIL = 2000;

const lastLine = (text: string) => text.trim().split("\n").at(-1)?.trim() ?? "";

export const reviewOf = async (
	ports: BoardPorts,
	task: Task,
	core: CoreTask | undefined,
): Promise<Pick<TaskDetail, "review" | "reviewPacket">> => {
	const review = core?.data.review;

	if (!core || !review) {
		return { review: null, reviewPacket: null };
	}

	const at = Date.parse(task.updatedAt);
	return {
		review: {
			taskKey: task.key,
			reviewedSha: review.reviewedSha,
			attempt: core.data.attempts ?? 0,
			createdAt: at,
			runId: null,
			packet: {
				branch: core.data.branch ?? "",
				diffStat: lastLine(review.diffStat),
				files: await changedFiles(
					ports,
					core,
					review.reviewedSha,
					task.projectId,
				),
				verify: review.verify.map((result) => ({
					name: result.name,
					ok: result.ok,
					detail: result.output.slice(-TAIL),
				})),
				commits: review.commits,
				findings: [],
			},
			report: await agentReport(ports, core.data.threadId),
		},
		reviewPacket: {
			verify: review.verify.map((result) => ({
				name: result.name,
				ok: result.ok,
				code: null,
				summary: result.output.slice(-TAIL),
			})),
			markdown: markdownOf(review),
			sha: review.reviewedSha,
			at: new Date(at).toISOString(),
		},
	};
};
