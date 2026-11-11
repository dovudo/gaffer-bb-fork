// The task contract: what counts as done (ADR 0050). Read-only here; the owner edits it with
// `bb gaffer-bb contract set` or the contractSave call, and only the evaluator sets statuses and evidence.
import type { ContractViewData } from "../../../src/board/contract-task.js";
import {
	CriterionStatus,
	isWant,
	progressLine,
	statusMark,
} from "../../../src/contract/index.js";
import { createQueryStore, type Rpc, useQuery } from "../../shared/index.js";
import { Section } from "../section/index.js";

const contractStore = createQueryStore<Rpc, ContractViewData | null>({
	fetch: (rpc, key) => rpc.call("contractGet", { key }),
});

const TONE: Record<CriterionStatus, string> = {
	[CriterionStatus.Pending]: "text-muted-foreground",
	[CriterionStatus.Passed]: "text-emerald-500",
	[CriterionStatus.Failed]: "text-destructive",
};

const List = (props: { title: string; items: readonly string[] }) =>
	props.items.length === 0 ? null : (
		<div>
			<p className="text-muted-foreground">{props.title}</p>
			<ul className="list-disc pl-4">
				{props.items.map((item) => (
					<li key={item}>{item}</li>
				))}
			</ul>
		</div>
	);

export const ContractSection = (props: { taskKey: string }) => {
	const { value: shown, error } = useQuery(contractStore, props.taskKey);

	if (error !== null) {
		return (
			<Section title="Contract">
				<p className="text-xs text-destructive">{error}</p>
			</Section>
		);
	}

	if (shown === null) {
		return null;
	}

	return (
		<Section title="Contract">
			<div className="space-y-2 text-xs">
				<p className="text-muted-foreground">{progressLine(shown)}</p>
				<p className="whitespace-pre-wrap">{shown.goal}</p>
				<ul className="space-y-1">
					{shown.criteria.map((item) => (
						<li key={item.id}>
							<span
								className={`font-mono ${TONE[item.status]}`}
								title={item.status}
							>
								{statusMark(item.status)}
							</span>{" "}
							<code className="text-[11px] text-muted-foreground">
								{item.id}
							</code>{" "}
							{item.text}
							{isWant(item) && (
								<span className="text-muted-foreground"> (want)</span>
							)}
							<p className="ml-6 text-muted-foreground">
								check ({item.check.kind}): {item.check.how}
							</p>
							{item.evidence && (
								<details className="ml-6">
									<summary className="cursor-pointer select-none text-muted-foreground">
										Evidence
									</summary>
									<p className="mt-1 whitespace-pre-wrap">{item.evidence}</p>
								</details>
							)}
						</li>
					))}
				</ul>
				<List
					title="Gates (a person does these)"
					items={shown.gates.map((gate) => `${gate.kind}: ${gate.note}`)}
				/>
				<List title="Out of scope" items={shown.outOfScope} />
				<List title="Assumptions" items={shown.assumptions} />
			</div>
		</Section>
	);
};
