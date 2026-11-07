import type { ReactNode } from "react";

const Heading = (props: { children: string }) => {
	return (
		<h4 className="mb-1 text-[11px] font-medium text-muted-foreground">
			{props.children}
		</h4>
	);
};

export const Block = (props: { title: string; children: ReactNode }) => {
	return (
		<div>
			<Heading>{props.title}</Heading>
			{props.children}
		</div>
	);
};
