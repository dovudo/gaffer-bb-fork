import type { ReviewDecision } from "../../../src/board/ui.js";
import { CriterionStatus, statusMark } from "../../../src/contract/index.js";
import { markCells, shortSha } from "../../../src/ui/index.js";

const HEADING =
	"text-[11px] font-medium uppercase tracking-wide text-muted-foreground";

const markOf = (status: string) => {
	const known = Object.values(CriterionStatus).find(
		(value) => value === status,
	);

	return known ? statusMark(known) : "?";
};

const Marks = (props: { packet: ReviewDecision }) => {
	const { marks } = props.packet.review;

	if (!marks) {
		return null;
	}

	const sha = shortSha(marks.sha);

	return (
		<div>
			<p className={HEADING}>
				Проверка перед Review{sha ? ` — коммит ${sha}` : ""}
			</p>
			<p className="flex flex-wrap gap-x-3">
				{markCells(marks).map((item) => (
					<span key={item.name}>{item.text}</span>
				))}
			</p>
		</div>
	);
};

const Criteria = (props: { packet: ReviewDecision }) =>
	props.packet.criteria.length === 0 ? null : (
		<div>
			<p className={HEADING}>Критерии</p>
			<ul className="space-y-0.5">
				{props.packet.criteria.map((item) => (
					<li key={item.id} className="grid grid-cols-[2rem_1fr] gap-x-1">
						<span className="text-muted-foreground">{item.id}</span>
						<span>
							{markOf(item.status)} {item.text}
							{item.want && " (желательно)"}
							{item.evidence && (
								<span className="block text-muted-foreground">
									{item.evidence}
								</span>
							)}
						</span>
					</li>
				))}
			</ul>
		</div>
	);

const Gaps = (props: { packet: ReviewDecision }) => {
	const { unchecked } = props.packet;

	return (
		<div>
			<p className={HEADING}>Не проверено evaluator'ом</p>
			{unchecked === null ? (
				<p className="text-muted-foreground">evaluator не указал</p>
			) : unchecked.length === 0 ? (
				<p className="text-muted-foreground">всё проверено на живой системе</p>
			) : (
				<ul className="list-disc pl-4">
					{unchecked.map((item) => (
						<li key={item}>{item}</li>
					))}
				</ul>
			)}
		</div>
	);
};

const Diff = (props: { packet: ReviewDecision }) => {
	const { diff, risks, fallbackRisks } = props.packet;

	return diff === null && risks.length === 0 ? null : (
		<div>
			<p className={HEADING}>Diff</p>
			{diff && (
				<p>
					<span className="text-emerald-600">+{diff.added}</span>{" "}
					<span className="text-red-500">−{diff.removed}</span> · {diff.files}{" "}
					файлов
				</p>
			)}
			{risks.length > 0 && (
				<p>
					{fallbackRisks ? "Крупнейшие изменения: " : "Рискованные: "}
					{risks.map((item, index) => (
						<span key={item.file}>
							{index > 0 && " · "}
							<code className="font-mono text-[11px]">{item.file}</code> (
							{item.why})
						</span>
					))}
				</p>
			)}
		</div>
	);
};

export const PacketFacts = (props: { packet: ReviewDecision }) => (
	<>
		<Marks packet={props.packet} />
		<Criteria packet={props.packet} />
		<Gaps packet={props.packet} />
		<Diff packet={props.packet} />
	</>
);
