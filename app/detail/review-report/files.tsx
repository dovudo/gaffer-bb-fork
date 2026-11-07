import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import type { ReviewRecord } from "./types.js";

type File = ReviewRecord["packet"]["files"][number];

const FileName = (props: { file: File }) => {
	const navigate = useBbNavigate();
	const { file } = props;

	if (!file.url) {
		return <span className="min-w-0 truncate">{file.path}</span>;
	}

	const url = file.url;

	return (
		<a
			href={url}
			className="min-w-0 truncate text-sky-400 hover:underline"
			onClick={(event) => {
				if (navigate.openUrl(url)) {
					event.preventDefault();
				}
			}}
		>
			{file.path}
		</a>
	);
};

export const ChangedFiles = (props: { files: File[] }) => {
	return (
		<ul className="space-y-0.5 font-mono">
			{props.files.map((file) => (
				<li key={file.path} className="flex items-center gap-2">
					<FileName file={file} />
					<span className="shrink-0 text-emerald-500">+{file.added}</span>
					<span className="shrink-0 text-destructive">-{file.removed}</span>
				</li>
			))}
		</ul>
	);
};
