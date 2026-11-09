import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import type { TaskDetail } from "../../../src/board/ui.js";
import { prStateText } from "../../../src/ui/index.js";
import { Section } from "../section/index.js";

// The task's pull request: the link, its last known state, and what to do while it waits (ADR 0042).
// The actions themselves (Check PR, Rework, Mark merged, Cancel) are the stage's flow actions below.
export const PrSection = (props: { detail: TaskDetail }) => {
	const navigate = useBbNavigate();
	const { pr, stage } = props.detail;

	if (!pr) {
		return null;
	}

	return (
		<Section title="Pull request">
			<p className="text-xs">
				<a
					href={pr.url}
					className="text-sky-400 hover:underline"
					onClick={(event) => {
						if (navigate.openUrl(pr.url)) {
							event.preventDefault();
						}
					}}
				>
					PR #{pr.number}
				</a>
				<span className="ml-2 text-muted-foreground">
					{prStateText(pr.state)}
				</span>
			</p>
			{stage === "pr_open" && (
				<p className="mt-1 text-xs text-muted-foreground">
					PR ждёт проверки. «Проверить PR» читает статус на GitHub; чтобы
					доработать, напишите комментарий и нажмите «Доработать».
				</p>
			)}
		</Section>
	);
};
