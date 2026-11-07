export const TitleHeading = (props: {
	title: string;
	locked: boolean;
	onEdit: () => void;
}) => {
	return (
		<h2 className="text-xl font-semibold leading-snug">
			{props.locked ? (
				props.title
			) : (
				<button
					type="button"
					title="Edit title"
					onClick={props.onEdit}
					className="rounded text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{props.title}
				</button>
			)}
		</h2>
	);
};
