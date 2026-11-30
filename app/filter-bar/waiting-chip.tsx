import { useCallback, useRef, useState } from "react";
import { type Filters, WAITING_LABEL } from "../../src/ui/index.js";
import {
	PillTone,
	pillClass,
	useOutsideClose,
	useOverlayEscape,
} from "../shared/index.js";
import { NeedsYouCount } from "./needs-you-count.js";
import { QuestionsCount } from "./questions-count.js";
import { ReviewCount } from "./review-count.js";

// «Ждут меня: N» (ADR 0090, 0094): what the Focus view shows as one amber number; a press opens the Needs you,
// review and questions filters with their own counts. Filled while any of them is on.
export const WaitingChip = (props: {
	// What Focus shows: its decisions and start questions (focusQueue).
	total: number;
	needsYou: number;
	review?: number;
	questions?: number;
	filters: Filters;
	setFilters: (filters: Filters) => void;
}) => {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setOpen(false), []);
	const { filters, setFilters } = props;
	const { total } = props;
	const on = filters.attention || filters.review || filters.questions;
	const pair = { filters, setFilters };

	useOutsideClose(open, root, close);
	useOverlayEscape(open, close);

	return (
		<div ref={root} className="relative shrink-0">
			<button
				type="button"
				aria-haspopup="true"
				aria-expanded={open}
				title="Решения и вопросы о старте, как в Фокусе"
				onClick={() => setOpen(!open)}
				className={pillClass(PillTone.Amber, total, on)}
			>
				{WAITING_LABEL}: {total}
			</button>
			{open && (
				<fieldset
					aria-label={WAITING_LABEL}
					className="absolute right-0 top-8 z-30 flex flex-col items-stretch gap-1 rounded-md border border-border bg-popover p-1.5 text-popover-foreground shadow-md"
				>
					<NeedsYouCount count={props.needsYou} {...pair} />
					<ReviewCount count={props.review ?? 0} {...pair} />
					<QuestionsCount count={props.questions ?? 0} {...pair} />
				</fieldset>
			)}
		</div>
	);
};
