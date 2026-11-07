export const trackerRequirer = (trackerId: string | null) => () => {
	if (trackerId === null) {
		throw new Error("No tracker");
	}

	return trackerId;
};
