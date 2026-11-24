import { useState } from "react";
import type { LayoutAction, ReviewDecision } from "../../../src/board/ui.js";
import { recommendation } from "../../../src/ui/index.js";
import { Button, ErrorLine, ThreadLink } from "../../shared/index.js";
import { stageEffect } from "../banner/submit-decision.js";
import { Section } from "../section/index.js";
import { useTaskActions } from "../task-actions/index.js";
import { Checklist } from "./checklist.js";
import { PacketFacts } from "./facts.js";

export { reviewDecisionStore } from "./store.js";

// The decision packet of a Review task (ADR 0084): what was done, how to check it by hand, the marks, the criteria
// with their evidence, what the evaluator could not check, the diff, the recommendation, and the two answers.
export const ReviewPacketSection = (props: {
	packet: ReviewDecision;
	actions: readonly LayoutAction[];
}) => {
	const { packet } = props;
	const { review } = packet;
	const run = stageEffect(useTaskActions(), props.actions);
	const [comment, setComment] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const send = async (effect: string, text?: string) => {
		setBusy(true);
		const refused = await run(effect, text).catch((cause: unknown) =>
			cause instanceof Error ? cause.message : String(cause),
		);
		setBusy(false);
		setError(refused);
	};

	return (
		<Section title={review.plan ? "Решение: план" : "Решение"}>
			<div className="space-y-3 text-xs">
				{packet.done.length > 0 && (
					<div>
						<p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
							Что сделано
						</p>
						{packet.done.map((line) => (
							<p key={line}>{line}</p>
						))}
					</div>
				)}
				<Checklist packet={packet} />
				<PacketFacts packet={packet} />
				{review.marks && (
					<p className="rounded border border-emerald-500/30 bg-emerald-500/5 px-2 py-1.5 text-emerald-700">
						{recommendation(review.marks)}
					</p>
				)}
				<textarea
					value={comment}
					onChange={(event) => setComment(event.target.value)}
					aria-label="Комментарий для возврата"
					placeholder="Комментарий для возврата (необязательно, если «Принять»)"
					className="h-16 w-full rounded-md border border-border bg-transparent p-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				/>
				<div className="flex flex-wrap items-center gap-2">
					<Button
						tone="success"
						loading={busy}
						onClick={() => void send(review.accept)}
					>
						Принять
					</Button>
					<Button
						tone="warning"
						disabled={busy || comment.trim() === ""}
						onClick={() => void send(review.back, comment.trim())}
					>
						Вернуть с комментарием
					</Button>
					{packet.threadId && (
						<ThreadLink threadId={packet.threadId}>Открыть тред</ThreadLink>
					)}
				</div>
				<ErrorLine message={error} />
			</div>
		</Section>
	);
};
