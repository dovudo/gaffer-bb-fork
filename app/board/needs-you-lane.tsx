import type { ReactNode } from "react";

// The "Нужно вам" frame around the review and needs-human columns of the "all projects" board. Each column
// inside stays its own drop target with its own rules, so dragging works as on two plain columns.
export const NeedsYouLane = (props: { count: number; children: ReactNode }) => (
	<section
		aria-label="Нужно вам"
		className="flex shrink-0 flex-col gap-1 rounded-xl border-2 border-amber-400/60 bg-amber-400/5 p-1"
	>
		<h2 className="flex h-6 items-center gap-2 px-2 text-xs font-semibold text-amber-500">
			Нужно вам
			<span className="rounded-full bg-amber-400/20 px-1.5 text-[11px]">
				{props.count}
			</span>
		</h2>
		<div className="flex min-h-0 flex-1 gap-2">{props.children}</div>
	</section>
);
