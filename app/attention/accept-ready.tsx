import { AcceptState, acceptLine } from "../../src/ui/index.js";
import { ClampedText, TaskLink } from "../shared/index.js";
import { AcceptResultLine } from "./accept-result.js";
import type { AcceptItem } from "./types.js";
import type { useAccept } from "./use-accept.js";

// The tasks the dialog runs, one line each: «KEY — option → what it leads to», cut, whole on hover; ✓ once
// applied, a refusal in plain words with «Повторить».
export const AcceptReady = (props: {
	items: readonly AcceptItem[];
	accept: ReturnType<typeof useAccept>;
	onOpen: (() => void) | undefined;
}) =>
	props.items.length > 0 && (
		<ul className="flex flex-col" aria-label="Применю">
			{props.items.map((item) => {
				const result = props.accept.results[item.row.key];

				return (
					<li key={item.row.key} className="space-y-1 py-1">
						<p className="flex min-w-0 items-baseline gap-1.5">
							<TaskLink taskKey={item.row.key} onOpen={props.onOpen} />
							<span aria-hidden="true">—</span>
							<ClampedText
								text={acceptLine(item.row)}
								clamp="truncate"
								className="min-w-0 flex-1"
							/>
							{result?.state === AcceptState.Done && (
								<span className="shrink-0 text-emerald-600">✓ применено</span>
							)}
						</p>
						<AcceptResultLine
							result={result}
							busy={props.accept.busy}
							onRetry={() => props.accept.retry(item)}
						/>
					</li>
				);
			})}
		</ul>
	);
