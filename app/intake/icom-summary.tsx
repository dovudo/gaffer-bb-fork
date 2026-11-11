import type { Brief } from "../../src/intake/types.js";
import { icomGroups, riskLines } from "../../src/ui/index.js";
import { Block } from "./fields.js";

// The brief read as IDEF0: Inputs, Controls, Outputs, Mechanisms, built from the fields below, then the risks the
// pre-mortem found and what handles each. Read-only: the fields are edited in their own blocks.
export const IcomSummary = (props: { brief: Brief }) => {
	const risks = riskLines(props.brief);

	return (
		<Block title="Brief at a glance">
			<div className="grid gap-2 sm:grid-cols-2">
				{icomGroups(props.brief).map((group) => (
					<section
						key={group.part}
						aria-label={group.title}
						className="flex flex-col gap-1 rounded-md border border-border bg-background p-2 text-xs"
					>
						<h3 className="font-medium">
							{group.title}
							{!group.present && (
								<span className="ml-1 text-amber-400">missing</span>
							)}
						</h3>
						<p className="text-[11px] text-muted-foreground">{group.hint}</p>
						<ul className="list-disc pl-4 text-muted-foreground">
							{group.items.map((item) => (
								<li key={item} className="line-clamp-2">
									{item}
								</li>
							))}
						</ul>
					</section>
				))}
			</div>
			{risks.length > 0 && (
				<section aria-label="Risks" className="text-xs">
					<h3 className="font-medium">Risks (pre-mortem)</h3>
					<ul className="list-disc pl-4 text-muted-foreground">
						{risks.map((line) => (
							<li key={line}>{line}</li>
						))}
					</ul>
				</section>
			)}
		</Block>
	);
};
