import type { ReactNode } from "react";
import { ApplyRow } from "./apply-row.js";
import { Columns, DrainNotice, Lines } from "./preview-parts.js";
import { Refused } from "./refused.js";
import type { PreviewProps } from "./types-props.js";
import { useApply } from "./use-apply.js";

// Issues or warnings, columns, the changes against base, the Drain notice, Apply, and Preview again
// next to a refusal.
export const Preview = (props: PreviewProps): ReactNode => {
	const { preview } = props;
	const apply = useApply(props.trackerId, props.close);

	if (!preview.ok) {
		return <Refused issues={preview.issues} back={props.back} />;
	}

	return (
		<section className="flex flex-col gap-2">
			<h3 className="font-medium">Preview: {preview.spec.name}</h3>
			<Lines lines={preview.warnings} className="text-amber-500" />
			{preview.currentIssue && (
				<p className="text-xs text-destructive">{preview.currentIssue}</p>
			)}
			<Columns columns={preview.columns} />
			<h4 className="text-xs font-medium">Changes against {preview.base}</h4>
			{preview.changes.length === 0 ? (
				<p className="text-xs text-muted-foreground">No changes</p>
			) : (
				<Lines lines={preview.changes} className="font-mono" />
			)}
			{preview.openTasks > 0 && (
				<DrainNotice
					openTasks={preview.openTasks}
					trackerId={props.trackerId}
				/>
			)}
			<Lines lines={apply.issues} className="text-destructive" />
			<ApplyRow
				apply={apply}
				same={preview.same}
				back={props.back}
				again={props.again}
				spec={preview.spec}
				baseVersion={preview.baseVersion}
			/>
		</section>
	);
};
