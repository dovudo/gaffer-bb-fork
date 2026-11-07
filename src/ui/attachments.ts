const IMAGE_EXTENSION = /\.(png|jpe?g|gif|webp|svg)$/i;

export const isImageAttachment = (attachment: {
	ref: string;
	title: string | null;
}) => {
	const ref = attachment.ref.trim();

	if (!/^(https?:|data:)/i.test(ref)) {
		return false;
	}
	if (/^data:image\//i.test(ref)) {
		return true;
	}

	const path = ref.split(/[?#]/)[0] ?? ref;

	return (
		IMAGE_EXTENSION.test(path) ||
		IMAGE_EXTENSION.test(attachment.title?.trim() ?? "")
	);
};
