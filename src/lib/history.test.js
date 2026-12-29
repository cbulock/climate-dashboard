import { describe, expect, it } from 'vitest';

import averageHistoryPoints, {
	smoothHistoryPoints,
	dashboardTrends,
	DAY_MS,
} from './history';

describe('averageHistoryPoints', () => {
	it('averages values and timestamps within 15-minute buckets', () => {
		const minute = 60 * 1000;

		expect(
			averageHistoryPoints([
				{ timestamp: 0, value: 10 },
				{ timestamp: 5 * minute, value: 20 },
				{ timestamp: 14 * minute, value: 30 },
				{ timestamp: 15 * minute, value: 40 },
			]),
		).toEqual([
			{ timestamp: (19 / 3) * minute, value: 20 },
			{ timestamp: 15 * minute, value: 40 },
		]);
	});

	it('ignores invalid samples', () => {
		expect(
			averageHistoryPoints([
				{ timestamp: 0, value: 12 },
				{ timestamp: Number.NaN, value: 30 },
				{ timestamp: 1000, value: Number.NaN },
			]),
		).toEqual([{ timestamp: 0, value: 12 }]);
	});

	it('supports wider buckets for slowly changing temperatures', () => {
		const minute = 60 * 1000;

		expect(
			averageHistoryPoints(
				[
					{ timestamp: 0, value: 70 },
					{ timestamp: 20 * minute, value: 72 },
					{ timestamp: 30 * minute, value: 74 },
				],
				30,
			),
		).toEqual([
			{ timestamp: 10 * minute, value: 71 },
			{ timestamp: 30 * minute, value: 74 },
		]);
	});

	it('smooths values without dropping their timestamps', () => {
		expect(
			smoothHistoryPoints(
				[
					{ timestamp: 1, value: 10 },
					{ timestamp: 2, value: 20 },
					{ timestamp: 3, value: 30 },
					{ timestamp: 4, value: 40 },
					{ timestamp: 5, value: 50 },
				],
				3,
			),
		).toEqual([
			{ timestamp: 1, value: 15 },
			{ timestamp: 2, value: 20 },
			{ timestamp: 3, value: 30 },
			{ timestamp: 4, value: 40 },
			{ timestamp: 5, value: 45 },
		]);
	});
});
describe('dashboard trends', () => {
	it.each([
		'sensor.outdoor_temp',
		'sensor.main_floor_temp',
		'sensor.pond_temp',
		'sensor.uv_index',
		'sensor.wind_avg',
	])(
		'softens short fluctuations in %s without changing endpoints or range',
		(id) => {
			const points = [2, 8, 2].map((value, i) => ({
				timestamp: i * 15 * 60 * 1000,
				value,
			}));
			const trend = dashboardTrends({ [id]: points }, DAY_MS, false)[id];
			expect(trend).toMatchObject({ low: 2, high: 8 });
			expect(trend.segments[0]).toEqual([
				points[0],
				{ timestamp: points[1].timestamp, value: 6 },
				points[2],
			]);
			expect(points[1].value).toBe(8);
		},
	);

	it('never smooths across gaps or widely spaced readings', () => {
		const points = [1, 1, 1, null, 7, 7, 7, 4, 7].map((value, i) => ({
			timestamp: [0, 1, 2, 3, 4, 5, 6, 60, 120][i] * 60 * 1000,
			value,
		}));
		const id = 'sensor.pond_temp';
		const trend = dashboardTrends({ [id]: points }, DAY_MS, false)[id];
		expect(trend.segments).toEqual([points.slice(0, 3), points.slice(4)]);
	});

	it('leaves classic pond history unchanged', () => {
		const peak = [1, 4, 1].map((value, timestamp) => ({ timestamp, value }));
		const classic = dashboardTrends({ 'sensor.pond_temp': peak }, DAY_MS, true);
		expect(classic['sensor.pond_temp'].segments).toEqual([peak]);
	});

	it('uses one temperature scale and the original extremes', () => {
		const points = (values) =>
			values.map((value, i) => ({ timestamp: (i * DAY_MS) / 2, value }));
		const history = {
			'sensor.outdoor_temp': points([50, 70, 58]),
			'sensor.main_floor_temp': points([69, 70, 69]),
			'sensor.pond_temp': points([65, 68, 64]),
		};
		const result = dashboardTrends(history, DAY_MS, false);
		expect(result['sensor.outdoor_temp']).toMatchObject({
			span: 20,
			low: 50,
			high: 70,
			partial: false,
		});
		expect(result['sensor.main_floor_temp']).toMatchObject({
			span: 20,
			low: 69,
			high: 70,
			partial: false,
		});
		expect(result['sensor.pond_temp'].span).toBe(4);
		expect(
			dashboardTrends(history, DAY_MS, true)['sensor.main_floor_temp'].span,
		).toBe(1);
	});
	it('splits wind averages at unavailable states and never treats them as zero', () => {
		const values = [8, 10, null, 11, 9];
		const history = {
			'sensor.wind_avg': values.map((value, i) => ({
				timestamp: i * 1000,
				value,
			})),
		};
		const trend = dashboardTrends(history, DAY_MS, false)['sensor.wind_avg'];
		expect(trend.low).toBe(8);
		expect(trend.segments).toHaveLength(2);
	});
});
