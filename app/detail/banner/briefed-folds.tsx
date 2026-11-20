// The briefer's folded parts: what it checked itself, and the technical facts (with the rule it proposes).
import type { OwnerBrief } from "../../../src/ui/index.js";

const SUMMARY = "cursor-pointer select-none text-muted-foreground";
const BODY =
	"mt-2 whitespace-pre-wrap rounded border border-border bg-background/60 p-2";

export const BriefedFolds = (props: {
	owner: OwnerBrief;
	// The last review ran on the fallback reviewer (ADR 0076): said here, never above the fold.
	reviewer?: string | null;
}) => {
	const { verified, details, rule } = props.owner;

	return (
		<div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
			{verified !== "" && (
				<details className="min-w-0 open:basis-full">
					<summary className={SUMMARY}>Что проверено</summary>
					<p className={BODY}>{verified}</p>
				</details>
			)}
			{(details !== "" || rule || props.reviewer) && (
				<details className="min-w-0 open:basis-full">
					<summary className={SUMMARY}>Технические детали</summary>
					<div className={BODY}>
						{props.reviewer && (
							<p className="mb-1 text-muted-foreground">{props.reviewer}</p>
						)}
						{details}
						{rule && (
							<p className="mt-1 text-muted-foreground">
								Правило на будущее: {rule}
							</p>
						)}
					</div>
				</details>
			)}
		</div>
	);
};
