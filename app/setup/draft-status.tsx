import type { ReactNode } from "react";
import { DraftState, type FlowDraft } from "../../src/board/ui.js";
import { Button, ThreadLink } from "../shared/index.js";
import type { DraftStatusProps } from "./types-props.js";

const runningText = (idle: boolean) =>
	idle ? "Idle with no reply yet." : "The agent is drafting the flow…";

// What the draft's last flowDraft answer says, before Preview draft or Check again.
const stateText = (result: FlowDraft | null): string => {
	if (result === null) {
		return "Starting…";
	}

	if (result.state === DraftState.Running) {
		return runningText(result.idle);
	}

	return result.state === DraftState.Failed ? result.reason : "Draft ready.";
};

// The started thread with its path warning, the draft state, Check again and Preview draft (ADR 0027).
export const DraftStatus = (props: DraftStatusProps): ReactNode => {
	const { started, draft } = props;
	const { result } = draft;

	return (
		<div className="flex flex-col gap-1 text-xs">
			<p className="text-amber-500">
				The agent runs in {started.path} with the preset's permissions; it is
				asked not to edit files.
			</p>
			<p>
				Thread <ThreadLink threadId={started.threadId} />:{" "}
				<span
					className={
						result?.state === DraftState.Failed ? "text-destructive" : ""
					}
				>
					{stateText(result)}
				</span>
			</p>
			{draft.error && <p className="text-destructive">{draft.error}</p>}
			<div className="flex gap-2">
				{draft.canRecheck && (
					<Button onClick={draft.recheck}>Check again</Button>
				)}
				{result?.state === DraftState.Done && (
					<Button tone="primary" onClick={() => props.show(result.preview)}>
						Preview draft
					</Button>
				)}
			</div>
		</div>
	);
};
