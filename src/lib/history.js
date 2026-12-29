const MINUTE_IN_MS = 60 * 1000;

const averageHistoryPoints = (points = [], bucketMinutes = 15) => {
	const bucketSize = bucketMinutes * MINUTE_IN_MS;
	const buckets = new Map();

	points.forEach(({ timestamp, value }) => {
		const numericTimestamp = Number(timestamp);
		const numericValue = Number(value);

		if (!Number.isFinite(numericTimestamp) || !Number.isFinite(numericValue)) {
			return;
		}

		const bucketStart = Math.floor(numericTimestamp / bucketSize) * bucketSize;
		const bucket = buckets.get(bucketStart) || {
			timestampTotal: 0,
			valueTotal: 0,
			count: 0,
		};

		bucket.timestampTotal += numericTimestamp;
		bucket.valueTotal += numericValue;
		bucket.count += 1;
		buckets.set(bucketStart, bucket);
	});

	return Array.from(buckets.values())
		.map(({ timestampTotal, valueTotal, count }) => ({
			timestamp: timestampTotal / count,
			value: valueTotal / count,
		}))
		.sort((left, right) => left.timestamp - right.timestamp);
};

export const smoothHistoryPoints = (points = [], windowSize = 7) => {
	const validPoints = points
		.map(({ timestamp, value }) => ({
			timestamp: Number(timestamp),
			value: Number(value),
		}))
		.filter(
			({ timestamp, value }) =>
				Number.isFinite(timestamp) && Number.isFinite(value),
		)
		.sort((left, right) => left.timestamp - right.timestamp);
	const radius = Math.max(1, Math.floor(windowSize / 2));

	return validPoints.map((point, index) => {
		const windowStart = Math.max(0, index - radius);
		const windowEnd = Math.min(validPoints.length, index + radius + 1);
		const window = validPoints.slice(windowStart, windowEnd);
		const value =
			window.reduce((total, sample) => total + sample.value, 0) / window.length;

		return { timestamp: point.timestamp, value };
	});
};

export default averageHistoryPoints;

export const DAY_MS = 24 * 60 * MINUTE_IN_MS;

// A null state separates runs of valid samples. Never average across it.
export const createTrend = (points, end, transform = (values) => values) => {
	const start = end - DAY_MS;
	const segments = [];
	let run = [];
	let low = Infinity;
	let high = -Infinity;
	let hasGap = false;
	const flush = () => {
		if (run.length > 1) {
			segments.push(transform(run));
		}
		run = [];
	};
	points.forEach(({ timestamp, value }, index) => {
		if (!Number.isFinite(timestamp) || timestamp > end) return;
		if (timestamp < start && points[index + 1]?.timestamp <= start) return;
		if (!Number.isFinite(value)) {
			hasGap = true;
			flush();
			return;
		}
		low = Math.min(low, value);
		high = Math.max(high, value);
		run.push({ timestamp: Math.max(timestamp, start), value });
	});
	flush();
	const partial =
		segments.length !== 1 || segments[0][0].timestamp > start || hasGap;
	if (!segments.length) return undefined;
	return {
		segments,
		start,
		end,
		low,
		high,
		partial,
		span: high - low,
	};
};

const windAverages = (run) => {
	const averaged = averageHistoryPoints(run);
	return [run[0], ...averaged.slice(1, -1), run[run.length - 1]];
};

// Limit smoothing to nearby readings in the same uninterrupted stretch.
// Keep both ends anchored, including the most recent reading.
const smoothTrend = (run) => {
	const radius = 20 * MINUTE_IN_MS;
	const neighbors = 4;
	return run.map((point, index) => {
		if (index === 0 || index === run.length - 1) return point;

		let weightedDelta = 0;
		let weightSum = 0;
		const start = Math.max(0, index - neighbors);
		const end = Math.min(run.length - 1, index + neighbors);
		for (let i = start; i <= end; i += 1) {
			const distance = Math.abs(run[i].timestamp - point.timestamp);
			const weight = Math.max(0, radius - distance);
			weightedDelta += (run[i].value - point.value) * weight;
			weightSum += weight;
		}
		return { ...point, value: point.value + weightedDelta / weightSum };
	});
};

export const dashboardTrends = (history, end, classic) => {
	const trends = Object.fromEntries(
		Object.entries(history).map(([id, points]) => {
			const trend = createTrend(points, end, (run) => {
				const samples = id === 'sensor.wind_avg' ? windAverages(run) : run;
				if (!classic) return smoothTrend(samples);
				if (['sensor.outdoor_temp', 'sensor.main_floor_temp'].includes(id)) {
					return smoothHistoryPoints(samples, 15);
				}
				return samples;
			});
			return [id, trend];
		}),
	);
	if (!classic) {
		const outdoor = trends['sensor.outdoor_temp'];
		const indoor = trends['sensor.main_floor_temp'];
		const span = Math.max(10, outdoor?.span || 0, indoor?.span || 0);
		if (outdoor) outdoor.span = span;
		if (indoor) indoor.span = span;
	}
	return trends;
};
