import type { TaskDetail } from "../../src/board/ui.js";
import type { FocusWrites } from "../../src/ui/index.js";
import { offerRule } from "./offers.js";

// «Не спрашивать о таком?» once a recommending row of `detail` was answered, as on the card (ADR 0077).
export const offerFor =
	(detail: TaskDetail): NonNullable<FocusWrites["answered"]> =>
	(owner, option) =>
		offerRule({
			taskKey: detail.task.key,
			projectId: detail.task.tracker,
			projectName: detail.tracker?.projectName ?? null,
			owner,
			option,
			actions: detail.actions,
		});
