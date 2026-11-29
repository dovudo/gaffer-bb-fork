import type { BoardRow } from "../../src/board/ui.js";
import {
	doneFacts,
	happenedOf,
	nowOf,
	readyBrief,
} from "../../src/ui/index.js";
import type { CardModel } from "./types.js";

const HEAD =
	"text-[11px] font-medium uppercase tracking-wide text-muted-foreground";

// «Что сделано» and «Что сейчас / почему остановилась», from the data Gaffer keeps (ADR 0091).
export const CardFacts = (props: { row: BoardRow; model: CardModel }) => {
	const { row, model } = props;
	const { detail } = model;
	const brief = readyBrief(detail.brief);
	const marks = row.review?.marks ?? null;
	const facts = doneFacts({
		done: model.packet?.done ?? [],
		happened: happenedOf(detail.comments),
		verified: brief?.verified ?? "",
		checks: detail.review?.packet.verify ?? [],
		criteria: marks ? { passed: marks.passed, total: marks.total } : null,
		commits: detail.review?.packet.commits ?? [],
		pr: detail.pr ?? null,
	});
	const now = nowOf({
		briefNow: brief?.now ?? null,
		effectError: detail.effectError ?? null,
		review: Boolean(row.review),
		happened: model.decision?.happened ?? [],
	});

	return (
		<div className="space-y-3 text-sm">
			<div className="space-y-1">
				<p className={HEAD}>Что сделано</p>
				{facts.length === 0 ? (
					<p className="text-muted-foreground">
						Записанных фактов нет — загляни в тред.
					</p>
				) : (
					<ul className="list-disc space-y-0.5 pl-5">
						{facts.map((line) => (
							<li key={line}>{line}</li>
						))}
					</ul>
				)}
			</div>
			<div className="space-y-1">
				<p className={HEAD}>Что сейчас / почему остановилась</p>
				<p className="whitespace-pre-wrap">{now}</p>
			</div>
		</div>
	);
};
