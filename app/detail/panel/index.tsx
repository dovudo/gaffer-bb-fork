// The task detail panel: loads one task's detail through the query store, guards
// every response against a newer one, and owns the panel's toolbar and error line.
import { useRpc } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "../../../src/board/index.js";
import { ErrorLine } from "../../shared/index.js";
import { DetailBody } from "../body/index.js";
import { TaskActionsProvider } from "../task-actions/index.js";
import { Toolbar } from "./toolbar.js";
import type { PanelProps, PanelSize } from "./types.js";

import { useActionHelpers } from "./use-actions-helpers.js";
import { useTaskPrefixes } from "./use-prefixes.js";
import { useShown } from "./use-shown.js";

export type { PanelSize };

// The panel's one scroll area: vertical only, it does not hand its scroll to the board, long words
// (paths, hashes, URLs, check commands) break instead of widening it; a code block scrolls inside itself.
// The bottom padding keeps the last button above a phone's home indicator.
const BODY =
	"min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] [overflow-wrap:anywhere]";

/** Loads one task's detail and refetches it on "gaffer-changed". */
export const TaskDetailPanel = (props: PanelProps) => {
	const rpc = useRpc<typeof rpcContract>();
	const { detail, error } = useShown(props.taskKey);
	/** The task shown: the actions act on it, not on a selection still loading. */
	const key = detail?.task.key ?? props.taskKey;
	const version = detail?.task.version ?? null;
	const helpers = useActionHelpers(rpc, props, key, version);
	const taskPrefixes = useTaskPrefixes(rpc, detail?.tracker?.prefix);
	const stale = detail !== null && detail.task.key !== props.taskKey;

	return (
		<div className="flex h-full min-h-0 min-w-0 flex-col text-[13px]">
			<Toolbar
				taskKey={props.taskKey}
				threadId={detail?.thread?.id ?? null}
				size={props.size}
				onSize={props.onSize}
				onClose={props.onClose}
			/>
			<div className={BODY}>
				{error && (
					<div className="px-4 pb-2">
						<ErrorLine message={error} />
					</div>
				)}
				{stale && (
					<p className="px-4 pb-2 text-xs text-muted-foreground">Loading…</p>
				)}
				{detail === null ? (
					!error && (
						<p className="px-4 text-xs text-muted-foreground">Loading…</p>
					)
				) : (
					<div
						className={stale ? "pointer-events-none opacity-50" : "contents"}
					>
						<TaskActionsProvider rpc={rpc} taskKey={key} helpers={helpers}>
							<DetailBody
								detail={detail}
								taskPrefixes={taskPrefixes}
								approval={props.approval}
								layout={props.layout}
								onMove={props.move}
							/>
						</TaskActionsProvider>
					</div>
				)}
			</div>
		</div>
	);
};
