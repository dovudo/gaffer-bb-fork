import type { ReactNode } from "react";

const HEADING =
	"text-[11px] font-medium uppercase tracking-wide text-muted-foreground";

/** `collapsed`: the section starts closed, for facts a person rarely needs. */
export const Section = (props: {
	title: string;
	collapsed?: boolean;
	children: ReactNode;
}) => {
	if (props.collapsed) {
		return (
			<details className="border-t border-border px-4 py-3">
				<summary className={`cursor-pointer select-none ${HEADING}`}>
					{props.title}
				</summary>
				<div className="mt-2">{props.children}</div>
			</details>
		);
	}

	return (
		<section className="border-t border-border px-4 py-3">
			<h3 className={`mb-2 ${HEADING}`}>{props.title}</h3>
			{props.children}
		</section>
	);
};

export const Fact = (props: { name: string; children: ReactNode }) => {
	return (
		<>
			<dt className="text-muted-foreground">{props.name}</dt>
			<dd className="min-w-0 truncate font-mono">{props.children}</dd>
		</>
	);
};
