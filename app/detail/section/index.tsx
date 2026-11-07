import type { ReactNode } from "react";

export const Section = (props: { title: string; children: ReactNode }) => {
	return (
		<section className="border-t border-border px-4 py-3">
			<h3 className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
				{props.title}
			</h3>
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
