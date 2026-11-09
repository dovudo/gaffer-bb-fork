import type { TaskDetail } from "../../../src/board/ui.js";
import { Fact, Section } from "../section/index.js";

type Ledger = NonNullable<TaskDetail["ledger"]>;

export const RunSection = (props: { ledger: Ledger }) => {
	const { ledger } = props;

	return (
		<Section title="Run" collapsed>
			<dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-xs">
				<Fact name="Phase">{ledger.phase}</Fact>
				<Fact name="Attempt">{ledger.attempt}</Fact>
				<Fact name="Rejections">{ledger.rejections}</Fact>
				<Fact name="Run">{ledger.runId ?? "—"}</Fact>
				<Fact name="Branch">{ledger.branch ?? "—"}</Fact>
				<Fact name="Reviewed SHA">
					{ledger.reviewedSha?.slice(0, 12) ?? "—"}
				</Fact>
			</dl>
		</Section>
	);
};
