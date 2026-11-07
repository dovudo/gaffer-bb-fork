import { useState } from "react";
import { isImageAttachment } from "../../../src/ui/index.js";
import { useOverlayEscape } from "../hotkeys/index.js";
import { type AttachmentView, Lightbox } from "./lightbox.js";

// Image attachments as a thumbnail grid that enlarges on click; other attachments as names.
export const Thumbs = (props: { attachments: readonly AttachmentView[] }) => {
	const [open, setOpen] = useState<AttachmentView | null>(null);

	useOverlayEscape(open !== null, () => setOpen(null));

	const images = props.attachments.filter(isImageAttachment);
	const others = props.attachments.filter((item) => !isImageAttachment(item));

	if (props.attachments.length === 0) {
		return null;
	}

	return (
		<div className="flex flex-col gap-2">
			{images.length > 0 && (
				<div className="flex flex-wrap gap-2">
					{images.map((image) => (
						<button
							key={image.id}
							type="button"
							title={image.title ?? image.ref}
							onClick={() => setOpen(image)}
							className="size-20 overflow-hidden rounded-md border border-border hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<img
								src={image.ref}
								alt={image.title ?? ""}
								className="size-full object-cover"
							/>
						</button>
					))}
				</div>
			)}
			{others.map((other) => (
				<span
					key={other.id}
					className="truncate text-xs text-muted-foreground"
					title={other.ref}
				>
					{other.title ?? other.ref}
				</span>
			))}
			{open && <Lightbox image={open} onClose={() => setOpen(null)} />}
		</div>
	);
};
