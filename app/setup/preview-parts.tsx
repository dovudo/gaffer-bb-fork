import type { PreviewColumn } from "../../src/board/ui.js";

// One line per entry; nothing for none.
export const Lines = (props: {
	lines: readonly string[];
	className: string;
}) =>
	props.lines.length === 0 ? null : (
		<ul className={`list-disc pl-5 text-xs ${props.className}`}>
			{props.lines.map((line) => (
				<li key={line}>{line}</li>
			))}
		</ul>
	);

// The board columns the spec alone resolves (ADR 0026).
export const Columns = (props: { columns: readonly PreviewColumn[] }) => (
	<div className="flex flex-wrap gap-1">
		{props.columns.map((column) => (
			<span
				key={column.stage}
				title={`${column.stage}: drag ${column.drag}${column.drop ? ", drop" : ""}`}
				className="rounded border border-border px-2 py-0.5 text-xs"
			>
				{column.title}
			</span>
		))}
	</div>
);

// Open tasks stay on their flow under Drain; Migrate is a CLI call (ADR 0026).
export const DrainNotice = (props: {
	openTasks: number;
	trackerId: string;
}) => (
	<p className="text-xs text-amber-500">
		{props.openTasks} open {props.openTasks === 1 ? "task stays" : "tasks stay"}{" "}
		on their current flow (Drain). To move them, run{" "}
		<code className="font-mono">
			bb plugin rpc call gaffer-bb migrateFlow --input-file input.json
		</code>{" "}
		with{" "}
		<code className="font-mono">
			{JSON.stringify({ projectId: props.trackerId })}
		</code>{" "}
		(README, Flow versions).
	</p>
);
