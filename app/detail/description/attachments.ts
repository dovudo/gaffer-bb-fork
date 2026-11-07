import { isImageAttachment, isInlineImageRef } from "../../../src/ui/index.js";

/** Images from other hosts show as links, so opening a task makes no third-party request. */
export const splitAttachments = <
	Attachment extends { ref: string; title: string | null },
>(
	attachments: readonly Attachment[],
	origin: string,
) => {
	const external = attachments.filter(
		(item) => isImageAttachment(item) && !isInlineImageRef(item.ref, origin),
	);
	const inline = attachments.filter((item) => !external.includes(item));

	return { inline, external };
};
