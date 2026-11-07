import type { ReactNode } from "react";
import { Button } from "../shared/index.js";
import { DescribeForm } from "./describe-form.js";
import { DraftStatus } from "./draft-status.js";
import type { DescribeProps } from "./types-props.js";
import { useDescribe } from "./use-describe.js";
import { useDraft } from "./use-draft.js";

// The description box, the blocked text, the path warning and the draft state with Check again, and
// Preview draft on Done.
export const Describe = (props: DescribeProps): ReactNode => {
	const describe = useDescribe(props.trackerId);
	const draft = useDraft(props.trackerId, describe.started?.threadId ?? null);

	return (
		<section className="flex flex-col gap-2">
			<h3 className="font-medium">Describe your flow</h3>
			{props.blocked === null ? (
				<DescribeForm pending={describe.pending} start={describe.start} />
			) : (
				<p className="text-xs text-muted-foreground">
					Not available: {props.blocked}.{" "}
					<Button tone="ghost" onClick={props.openSettings}>
						Open settings
					</Button>
				</p>
			)}
			{describe.error && (
				<p className="text-xs text-destructive">{describe.error}</p>
			)}
			{describe.started && (
				<DraftStatus
					started={describe.started}
					draft={draft}
					show={props.show}
				/>
			)}
		</section>
	);
};
