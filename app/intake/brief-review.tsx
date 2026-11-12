import type { Brief } from "../../src/intake/types.js";
import { howCheckedWord, reviewOf } from "../../src/ui/index.js";

const Heading = (props: { children: string; count?: number }) => (
	<h3 className="mb-2 flex items-baseline gap-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
		{props.children}
		{props.count !== undefined && (
			<span className="font-normal normal-case tracking-normal">
				{props.count}
			</span>
		)}
	</h3>
);

// The brief to read before approving: the goal, the conditions of done, what the pipeline will not do. How each
// condition is checked and the context behind the brief are one click away, so the page reads top to bottom.
export const BriefReview = (props: { brief: Brief }) => {
	const review = reviewOf(props.brief);

	return (
		<div className="flex flex-col gap-6 text-sm">
			<header className="flex flex-col gap-1">
				<h2 className="text-balance text-base font-semibold leading-snug">
					{props.brief.title}
				</h2>
				<p className="text-xs text-muted-foreground">
					{props.brief.size === "goal" ? "Goal: a planner splits it" : "Task"}
					{" · "}
					{review.musts} must
					{review.wants > 0 ? `, ${review.wants} nice to have` : ""}
					{" · "}
					{review.gates.length} thing{review.gates.length === 1 ? "" : "s"} the
					pipeline will not do
					{review.addedCount > 0 && (
						<>
							{" · "}
							<span className="text-amber-400">✦</span> {review.addedCount}{" "}
							added by the interviewer
						</>
					)}
				</p>
			</header>

			<section aria-label="Goal">
				<Heading>Goal</Heading>
				<p className="whitespace-pre-wrap text-pretty leading-relaxed">
					{review.goal}
				</p>
			</section>

			<section aria-label="Done when">
				<Heading count={review.criteria.length}>Done when</Heading>
				<ol className="flex flex-col gap-3">
					{review.criteria.map((item) => (
						<li key={item.id} className="flex gap-3">
							<span className="mt-0.5 w-7 shrink-0 font-mono text-xs text-muted-foreground">
								{item.id}
							</span>
							<div className="min-w-0 flex-1">
								<p className="text-pretty leading-snug">
									{item.want && (
										<span className="mr-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
											nice to have
										</span>
									)}
									{item.added && (
										<span
											role="img"
											className="mr-1.5 text-amber-400"
											title="The interviewer added this on its own: keep, edit or remove it"
											aria-label="added by the interviewer"
										>
											✦
										</span>
									)}
									{item.text}
								</p>
								<details className="mt-1 text-xs text-muted-foreground">
									<summary className="cursor-pointer select-none hover:text-foreground">
										Checked by {howCheckedWord(item.kind)}
									</summary>
									<p className="mt-1 whitespace-pre-wrap text-pretty">
										{item.how}
									</p>
								</details>
							</div>
						</li>
					))}
				</ol>
			</section>

			{review.gates.length > 0 && (
				<section aria-label="Stays with you">
					<Heading count={review.gates.length}>
						The pipeline will not, you decide
					</Heading>
					<ul className="flex flex-col gap-2">
						{review.gates.map((gate) => (
							<li key={`${gate.kind}:${gate.note}`} className="flex gap-3">
								<span className="w-14 shrink-0 text-xs font-medium capitalize text-muted-foreground">
									{gate.kind}
								</span>
								<span className="min-w-0 flex-1 text-pretty">{gate.note}</span>
							</li>
						))}
					</ul>
				</section>
			)}

			{review.outOfScope.length > 0 && (
				<section aria-label="Out of scope">
					<Heading count={review.outOfScope.length}>Out of scope</Heading>
					<ul className="list-disc pl-5 text-pretty text-muted-foreground">
						{review.outOfScope.map((line) => (
							<li key={line}>{line}</li>
						))}
					</ul>
				</section>
			)}

			{review.more.map((section) => (
				<details key={section.label} className="text-xs">
					<summary className="cursor-pointer select-none text-[11px] font-medium uppercase tracking-wide text-muted-foreground hover:text-foreground">
						{section.label}
					</summary>
					<div className="mt-2 flex flex-col gap-1.5 text-pretty text-muted-foreground">
						{section.lines.map((line) => (
							<p key={line} className="whitespace-pre-wrap">
								{line}
							</p>
						))}
					</div>
				</details>
			))}
		</div>
	);
};
