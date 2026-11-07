import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import { createContext, type ReactNode } from "react";
import type { Inline } from "../../../src/ui/index.js";
import { TaskLink, ThreadLink } from "../nav-links/index.js";

// Prefixes of the known trackers; only their task keys become links. Empty: no task links.
export const TaskPrefixesContext = createContext<readonly string[]>([]);

export const InlineView = (props: { tokens: readonly Inline[] }) => {
	const navigate = useBbNavigate();

	const render = (token: Inline, index: number): ReactNode => {
		switch (token.kind) {
			case "text":
				return token.text;
			case "bold":
				return (
					<strong key={index} className="font-semibold text-foreground">
						<InlineView tokens={token.children} />
					</strong>
				);
			case "italic":
				return (
					<em key={index}>
						<InlineView tokens={token.children} />
					</em>
				);
			case "code":
				return (
					<code
						key={index}
						className="rounded bg-muted px-1 py-px font-mono text-[11px]"
					>
						{token.text}
					</code>
				);
			case "link":
				return (
					<a
						key={index}
						href={token.href}
						className="text-sky-400 hover:underline"
						onClick={(event) => {
							if (navigate.openUrl(token.href)) {
								event.preventDefault();
							}
						}}
					>
						{token.label}
					</a>
				);
			case "thread":
				return (
					<ThreadLink key={index} threadId={token.threadId}>
						{token.label}
					</ThreadLink>
				);
			case "task":
				return <TaskLink key={index} taskKey={token.key} />;
		}
	};

	return <>{props.tokens.map(render)}</>;
};
