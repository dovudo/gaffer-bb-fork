import { useState } from "react";
import { type BoardRow, ReviewMark } from "../../src/board/ui.js";
import {
	checkLine,
	markCells,
	recommendation,
	shortSha,
} from "../../src/ui/index.js";
import { Button, ErrorLine } from "../shared/index.js";
import { useVerdict } from "./provider.js";
import { ReturnForm } from "./return-form.js";

const MARK_TONE: Readonly<Record<ReviewMark, string>> = {
	[ReviewMark.Passed]: "text-emerald-600",
	[ReviewMark.Failed]: "text-red-500",
	[ReviewMark.NotRun]: "text-muted-foreground",
};

// The Review card's own part (ADR 0082): the marks on their commit, the recommendation, «Принять» and «Вернуть»
// (it asks for a comment). A plan shows only its chip and the buttons. `relative` paints it above the card's
// click cover, so its buttons work.
export const ReviewStrip = (props: {
	row: BoardRow;
	// Opens the task panel, where the decision packet is (ADR 0084).
	onOpen: (key: string) => void;
}) => {
	const { row } = props;
	const review = row.review;
	const verdict = useVerdict();
	const [busy, setBusy] = useState(false);
	const [asking, setAsking] = useState(false);
	const [error, setError] = useState<string | null>(null);

	if (!review) {
		return null;
	}

	const run = async (effect: string, comment?: string) => {
		if (!verdict) {
			return;
		}

		setBusy(true);
		setError(null);
		const refused = await verdict(row, effect, comment);
		setBusy(false);
		setError(refused);

		if (refused === null) {
			setAsking(false);
		}
	};
	const { marks } = review;
	const sha = marks ? shortSha(marks.sha) : null;

	return (
		<div className="relative flex flex-col gap-1.5 border-t border-dashed border-border pt-1.5 text-[11px]">
			{review.plan && (
				<span className="self-start rounded bg-violet-500/15 px-1.5 font-semibold text-violet-600">
					plan
				</span>
			)}
			{marks && (
				<div className="flex flex-wrap gap-x-2 gap-y-0.5">
					{markCells(marks).map((item) => (
						<span key={item.name} className={MARK_TONE[item.mark]}>
							{item.text}
						</span>
					))}
					{sha && (
						<span className="font-mono text-muted-foreground">@ {sha}</span>
					)}
				</div>
			)}
			{marks && (
				<span className="text-[11.5px] leading-snug text-emerald-700">
					{recommendation(marks)}
				</span>
			)}
			{marks && checkLine(marks.steps) && (
				<button
					type="button"
					onClick={() => props.onOpen(row.key)}
					className="self-start text-[11.5px] text-blue-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{checkLine(marks.steps)}
				</button>
			)}
			{verdict && !asking && (
				<div className="flex gap-1.5">
					<Button
						tone="success"
						loading={busy}
						onClick={() => void run(review.accept)}
					>
						Принять
					</Button>
					<Button disabled={busy} onClick={() => setAsking(true)}>
						Вернуть
					</Button>
				</div>
			)}
			{asking && (
				<ReturnForm
					busy={busy}
					onSend={(comment) => void run(review.back, comment)}
					onCancel={() => setAsking(false)}
				/>
			)}
			<ErrorLine message={error} />
		</div>
	);
};
