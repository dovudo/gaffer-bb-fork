import { acceptLine, lookLine } from "../../src/ui/index.js";
import { ClampedText, TaskLink } from "../shared/index.js";
import type { AcceptItem } from "./types.js";

export const HELD_TITLE = "Не трогаю — посмотри сам";

// The tasks the guard leaves to the owner: the key, the recommendation if any, why, and a link to the task that
// gets the dialog out of the way.
export const AcceptHeld = (props: {
	items: readonly AcceptItem[];
	onOpen: (() => void) | undefined;
}) =>
	props.items.length > 0 && (
		<section
			aria-label={HELD_TITLE}
			className="space-y-1 border-t border-border pt-2"
		>
			<h3 className="text-[11px] font-semibold text-muted-foreground">
				{HELD_TITLE}
			</h3>
			<ul className="flex flex-col">
				{props.items.map(({ row, hold }) => (
					<li key={row.key} className="space-y-0.5 py-1">
						<p className="flex min-w-0 items-baseline gap-1.5">
							<TaskLink taskKey={row.key} onOpen={props.onOpen} />
							<span aria-hidden="true">—</span>
							<ClampedText
								text={acceptLine(row) || row.question}
								clamp="truncate"
								className="min-w-0 flex-1 text-muted-foreground"
							/>
						</p>
						<p className="text-amber-500">
							{hold && lookLine(hold, row.stale)}{" "}
							<TaskLink taskKey={row.key} onOpen={props.onOpen}>
								Открыть задачу
							</TaskLink>
						</p>
					</li>
				))}
			</ul>
		</section>
	);
