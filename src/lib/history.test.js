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
