import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import type { ReactNode } from "react";

// A link to a Linear issue, opened the way bb opens outside links.
export const LinearLink = (props: {
	url: string;
	className?: string;
	title?: string;
	children: ReactNode;
}) => {
	const navigate = useBbNavigate();

	return (
		<a
			href={props.url}
			target="_blank"
			rel="noreferrer"
			title={props.title ?? props.url}
			className={props.className}
			onClick={(event) => {
				event.stopPropagation();

				if (navigate.openUrl(props.url)) {
					event.preventDefault();
				}
			}}
		>
			{props.children}
		</a>
	);
};

// The Linear issue a task carries (ADR 0073): identifier and state, linked; amber once closed in Linear.
export const LinearChip = (props: {
	linear: {
		identifier: string;
		url: string;
		stateName: string;
		closed: boolean;
	};
}) => {
	const { linear } = props;

	return (
		<LinearLink
			url={linear.url}
			title={`Linear ${linear.identifier}: ${linear.stateName}`}
			className={`relative rounded px-1.5 font-mono text-[11px] hover:underline ${linear.closed ? "bg-amber-400/15 text-amber-500" : "bg-indigo-500/10 text-indigo-400"}`}
		>
			{linear.identifier} ·{" "}
			{linear.closed
				? `закрыта в Linear (${linear.stateName})`
				: linear.stateName}
		</LinearLink>
	);
};
