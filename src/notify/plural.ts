// The Russian word form for a count: 1 задача, 2 задачи, 5 задач.
export const plural = (
	count: number,
	one: string,
	few: string,
	many: string,
) => {
	const tens = count % 100;
	const units = count % 10;

	if (tens >= 11 && tens <= 14) {
		return many;
	}

	if (units === 1) {
		return one;
	}

	return units >= 2 && units <= 4 ? few : many;
};
