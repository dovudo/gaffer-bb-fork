import type { ReactNode } from "react";
import type { DigestView } from "../../src/board/schema-digest.js";
import { backlogLine, handledText, tokensText } from "../../src/digest/text.js";
import { LANES, waitedRu } from "../../src/ui/index.js";
import { TaskLink } from "../shared/index.js";

const Part = (props: { title: string; children: ReactNode }) => (
	<div className="flex flex-col gap-1">
		<h3 className="font-medium">{props.title}</h3>
		{props.children}
	</div>
);

const laneTitle = (lane: string) =>
	LANES.find((item) => item.id === lane)?.title ?? lane;

// The parts of «Сводка» that have something to say; each task links to its card.
export const DigestSections = (props: { digest: DigestView }) => {
	const { digest } = props;
	const handled = handledText(digest);

	return (
		<>
			{digest.waiting.length > 0 && (
				<Part title={`Ждут вас (${digest.waiting.length})`}>
					<ul className="flex flex-col gap-1 [overflow-wrap:anywhere]">
						{digest.waiting.map((item) => (
							<li key={item.key}>
								<TaskLink taskKey={item.key} /> {item.question}
								{item.recommended && (
									<span className="text-muted-foreground">
										{" "}
										· Рекомендую: {item.recommended}
									</span>
								)}
								<span className="text-muted-foreground">
									{" "}
									· ждёт {waitedRu(item.since, digest.until)}
								</span>
							</li>
						))}
					</ul>
				</Part>
			)}
			{digest.done.length > 0 && (
				<Part title={`Готово (${digest.done.length})`}>
					<ul className="flex flex-col gap-0.5">
						{digest.done.map((item) => (
							<li key={item.key}>
								<TaskLink taskKey={item.key} /> {item.title}
							</li>
						))}
					</ul>
				</Part>
			)}
			{digest.backlog > 0 && (
				<Part title="Проверка бэклога">
					<p className="text-muted-foreground">{backlogLine(digest)}</p>
				</Part>
			)}
			<Part title="Gaffer справился сам">
				<p className="text-muted-foreground">
					{handled || "ничего не понадобилось"}
				</p>
			</Part>
			{digest.stuck.length > 0 && (
				<Part title={`Застряли (${digest.stuck.length})`}>
					<ul className="flex flex-col gap-0.5">
						{digest.stuck.map((item) => (
							<li key={item.key}>
								<TaskLink taskKey={item.key} /> {item.title}
								<span className="text-muted-foreground">
									{" "}
									· {laneTitle(item.lane)}, без движения{" "}
									{waitedRu(item.since, digest.until)}
								</span>
							</li>
						))}
					</ul>
				</Part>
			)}
			<Part
				title={
					digest.tokensExact ? "Токены" : "Токены (треды, начатые за период)"
				}
			>
				<p className="text-muted-foreground">
					{digest.tokens.length === 0
						? "не потрачено"
						: digest.tokens
								.map((row) => `${row.project} ${tokensText(row.tokens)}`)
								.join(", ")}
				</p>
			</Part>
			{digest.goals.length > 0 && (
				<Part title="Токены по целям">
					<p className="text-muted-foreground">
						{digest.goals
							.map((goal) => `${goal.key} ${tokensText(goal.tokens)}`)
							.join(", ")}
					</p>
				</Part>
			)}
		</>
	);
};
