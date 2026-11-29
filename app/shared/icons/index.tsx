import type { ReactNode } from "react";

// Small line icons of the toolbar, drawn in the current text colour (16×16, decorative: the button names itself).
const Glyph = (props: { children: ReactNode }) => (
	<svg
		viewBox="0 0 16 16"
		fill="none"
		stroke="currentColor"
		strokeWidth={1.5}
		strokeLinecap="round"
		strokeLinejoin="round"
		className="size-3.5 shrink-0"
		aria-hidden="true"
	>
		{props.children}
	</svg>
);

export const BoardIcon = () => (
	<Glyph>
		<rect x="2" y="2.5" width="12" height="11" rx="1.5" />
		<path d="M6 2.5v11M10 2.5v11" />
	</Glyph>
);

export const ListIcon = () => (
	<Glyph>
		<path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" />
	</Glyph>
);

export const ActivityIcon = () => (
	<Glyph>
		<path d="M1.5 8h3l2-5 3 10 2-5h3" />
	</Glyph>
);

// Focus (ADR 0091): a target.
export const FocusIcon = () => (
	<Glyph>
		<circle cx="8" cy="8" r="5.5" />
		<circle cx="8" cy="8" r="2" />
	</Glyph>
);

export const SearchIcon = () => (
	<Glyph>
		<circle cx="7" cy="7" r="4.5" />
		<path d="M10.5 10.5 14 14" />
	</Glyph>
);

export const GearIcon = () => (
	<Glyph>
		<circle cx="8" cy="8" r="2.2" />
		<path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" />
	</Glyph>
);
