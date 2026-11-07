import { useCallback, useRef, useState } from "react";
import { useOverlayEscape } from "../hotkeys/index.js";
import { FilterChip } from "./chip.js";
import { type FilterOption, OptionList } from "./options.js";
import { useOutsideClose } from "./use-outside-close.js";

export { FilterChip, type FilterOption };

// A filter chip that opens a small menu of options; picking the held value clears it.
export const FilterMenu = (props: {
	label: string;
	value: string;
	options: readonly FilterOption[];
	onPick: (value: string) => void;
}) => {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setOpen(false), []);

	useOutsideClose(open, root, close);
	useOverlayEscape(open, close);

	const held = props.options.find((option) => option.value === props.value);

	return (
		<div ref={root} className="relative">
			<FilterChip
				label={props.label}
				active={props.value !== ""}
				expanded={open}
				onClick={() => setOpen(!open)}
			>
				{held && (
					<>
						<span aria-hidden className="text-muted-foreground">
							:
						</span>
						{held.icon}
						{held.label}
					</>
				)}
			</FilterChip>
			{open && (
				<OptionList
					options={props.options}
					value={props.value}
					onPick={(value) => {
						props.onPick(value);
						close();
					}}
				/>
			)}
		</div>
	);
};
