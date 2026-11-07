export interface AttachmentView {
	id: string;
	ref: string;
	title: string | null;
}

// Escape closes it through useOverlayEscape; a click anywhere closes it too.
export const Lightbox = (props: {
	image: AttachmentView;
	onClose: () => void;
}) => (
	<div
		role="dialog"
		aria-label={props.image.title ?? "Attachment"}
		className="fixed inset-0 z-50 bg-black/80"
	>
		<button
			type="button"
			aria-label="Close"
			onClick={props.onClose}
			className="flex size-full cursor-zoom-out items-center justify-center p-6"
		>
			<img
				src={props.image.ref}
				alt={props.image.title ?? ""}
				className="max-h-full max-w-full rounded-md object-contain"
			/>
		</button>
	</div>
);
