import { GateKind } from "../../src/contract/index.js";
import type { Brief } from "../../src/intake/types.js";
import { addGate, editGate, removeGate } from "../../src/ui/index.js";
import { Button, CONTROL } from "../shared/index.js";

const GATE_LABEL: Record<GateKind, string> = {
	[GateKind.Deploy]: "Deploy",
	[GateKind.Send]: "Send messages",
	[GateKind.Spend]: "Spend money",
	[GateKind.Delete]: "Delete data",
	[GateKind.Other]: "Other",
};

// Actions the pipeline prepares but never does by itself: a person does them.
export const GatesEditor = (props: {
	brief: Brief;
	onChange: (brief: Brief) => void;
}) => {
	const { brief, onChange } = props;

	return (
		<div className="flex flex-col gap-2">
			{brief.contract.gates.length === 0 && (
				<p className="text-xs text-muted-foreground">
					None: nothing here needs you to act.
				</p>
			)}
			{brief.contract.gates.map((gate, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: gates have no id; rows are only edited or removed in place
				<div key={index} className="flex flex-wrap gap-2">
					<select
						aria-label="Kind of action"
						value={gate.kind}
						onChange={(event) =>
							onChange(
								editGate(brief, index, {
									kind:
										Object.values(GateKind).find(
											(kind) => kind === event.target.value,
										) ?? gate.kind,
								}),
							)
						}
						className={CONTROL}
					>
						{Object.values(GateKind).map((kind) => (
							<option key={kind} value={kind}>
								{GATE_LABEL[kind]}
							</option>
						))}
					</select>
					<input
						aria-label="What exactly"
						placeholder="What exactly stays with you"
						value={gate.note}
						onChange={(event) =>
							onChange(editGate(brief, index, { note: event.target.value }))
						}
						className={`${CONTROL} min-w-0 flex-1`}
					/>
					<Button
						tone="ghost"
						aria-label="Remove gate"
						onClick={() => onChange(removeGate(brief, index))}
					>
						Remove
					</Button>
				</div>
			))}
			<Button className="self-start" onClick={() => onChange(addGate(brief))}>
				Add gate
			</Button>
		</div>
	);
};
