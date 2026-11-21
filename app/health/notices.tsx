import { useState } from "react";
import { noticesLine } from "../../src/ui/index.js";
import type { Notice } from "./use-notices.js";
import { useNotices } from "./use-notices.js";

const TONE = {
	bad: "bg-red-500/10 text-red-600",
	warn: "bg-amber-400/10 text-amber-600",
};

// One compact line: ▸, the sentence (cut to the line), and what it opens to.
const NoticeLine = (props: { notice: Notice; nested?: boolean }) => {
	const [open, setOpen] = useState(false);
	const { notice } = props;

	return (
		<div className={props.nested ? "pl-4" : ""}>
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className="flex w-full items-center gap-2 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span aria-hidden="true">{open ? "▾" : "▸"}</span>
				<span className={`min-w-0 flex-1 ${open ? "" : "truncate"}`}>
					{notice.text}
				</span>
			</button>
			{open && <div className="pb-1 pl-4 text-foreground">{notice.detail}</div>}
		</div>
	);
};

// The engine's health and a reviewer that is down, only while something is wrong (ADR 0076): one thin line each;
// two or more fold into «2 предупреждения», which opens to them.
export const Notices = () => {
	const notices = useNotices();
	const [open, setOpen] = useState(false);
	const [first] = notices;

	if (!first) {
		return null;
	}

	const tone = notices.some((notice) => notice.blocking) ? TONE.bad : TONE.warn;

	return (
		<section
			role="status"
			aria-label="Предупреждения"
			className={`border-b border-border px-4 py-0.5 text-xs ${tone}`}
		>
			{notices.length === 1 ? (
				<NoticeLine notice={first} />
			) : (
				<>
					<button
						type="button"
						aria-expanded={open}
						onClick={() => setOpen(!open)}
						className="flex w-full items-center gap-2 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<span aria-hidden="true">{open ? "▾" : "▸"}</span>
						<span className="font-medium">{noticesLine(notices.length)}</span>
						{!open && (
							<span className="min-w-0 flex-1 truncate opacity-80">
								{notices.map((notice) => notice.text).join(" · ")}
							</span>
						)}
					</button>
					{open &&
						notices.map((notice) => (
							<NoticeLine key={notice.id} notice={notice} nested />
						))}
				</>
			)}
		</section>
	);
};
