import type { ReactNode } from "react";
import { Button } from "../shared/index.js";
import type { ChooseProps } from "./types-props.js";

// "Use kanban": pick(kanban), disabled while pending.
export const Choose = (props: ChooseProps): ReactNode => (
	<section className="flex flex-col gap-2">
		<h3 className="font-medium">Start from a template</h3>
		<p className="text-xs text-muted-foreground">
			{props.kanban.name}:{" "}
			{props.kanban.columns.map((column) => column.title).join(" → ")}
		</p>
		<div>
			<Button loading={props.pending} onClick={() => props.pick(props.kanban)}>
				Use kanban
			</Button>
		</div>
	</section>
);
