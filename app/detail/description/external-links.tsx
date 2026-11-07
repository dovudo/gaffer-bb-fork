import { useBbNavigate } from "@get-bb/plugin-sdk/app";

export const ExternalLinks = (props: {
	attachments: readonly { id: string; ref: string; title: string | null }[];
}) => {
	const navigate = useBbNavigate();

	return props.attachments.map((attachment) => (
		<a
			key={attachment.id}
			href={attachment.ref}
			title={attachment.ref}
			className="block truncate text-xs text-sky-400 hover:underline"
			onClick={(event) => {
				if (navigate.openUrl(attachment.ref)) {
					event.preventDefault();
				}
			}}
		>
			{attachment.title ?? attachment.ref}
		</a>
	));
};
