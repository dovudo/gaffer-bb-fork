// The plugin's own silly mark: a party-hat face with googly eyes and its tongue out.
export const GoofyIcon = ({ className }: { className?: string }) => {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={1.6}
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
			aria-hidden="true"
		>
			<path d="M8.5 6.2 11 1.5l2.5 4.7" />
			<circle cx="11" cy="1.6" r="0.9" fill="currentColor" />
			<circle cx="12" cy="14" r="8" />
			<circle cx="8.6" cy="11.6" r="2.4" />
			<circle cx="15.4" cy="11.6" r="2.4" />
			<circle cx="9.4" cy="12.4" r="0.9" fill="currentColor" />
			<circle cx="14.6" cy="10.8" r="0.9" fill="currentColor" />
			<path d="M8.5 16.2c2 1.6 5 1.6 7 0" />
			<path d="M11 17.2v1.6a1.4 1.4 0 0 0 2.8 0v-1.7" />
		</svg>
	);
};
