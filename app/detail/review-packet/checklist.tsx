import { useState } from "react";
import type { ReviewDecision } from "../../../src/board/ui.js";

// The hand check as a checklist (ADR 0084): ticks are the owner's own and stay on this screen only.
export const Checklist = (props: { packet: ReviewDecision }) => {
	const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set());
	const { steps } = props.packet;

	if (steps.length === 0) {
		return null;
	}

	const toggle = (index: number) =>
		setTicked((now) => {
			const next = new Set(now);

			if (!next.delete(index)) {
				next.add(index);
			}

			return next;
		});

	return (
		<div className="space-y-1">
			<p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
				Как проверить руками
				{props.packet.fallbackSteps &&
					" (evaluator не дал шагов: критерии, оставленные вам)"}
			</p>
			<ol className="space-y-1">
				{steps.map((item, index) => (
					<li key={`${item.step}|${item.expected}`}>
						<label className="flex gap-2">
							<input
								type="checkbox"
								checked={ticked.has(index)}
								onChange={() => toggle(index)}
								className="mt-0.5"
							/>
							<span>
								<span className="font-medium">{index + 1}. </span>
								{item.step}
								<span className="block text-muted-foreground">
									Ожидается: {item.expected}
								</span>
							</span>
						</label>
					</li>
				))}
			</ol>
		</div>
	);
};
