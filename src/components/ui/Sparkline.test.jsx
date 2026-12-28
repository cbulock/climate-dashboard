import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Sparkline from './Sparkline';
import { createTrend, DAY_MS } from '../../lib/history';

const graph = (points) => {
	const end = Math.max(
		...points.map((p) => p.timestamp).filter(Number.isFinite),
	);
	const start = points[0].timestamp;
	const trend = createTrend(points, end);
	return <Sparkline trend={trend && { ...trend, start }} />;
};

describe('Sparkline', () => {
	it('does not render without at least two valid points', () => {
		const { container, rerender } = render(<Sparkline />);

		expect(container.querySelector('svg')).not.toBeInTheDocument();

		rerender(graph([{ timestamp: 1, value: 10 }]));

		expect(container.querySelector('svg')).not.toBeInTheDocument();
	});

	it('leaves missing intervals empty and anchors short history on the right', () => {
		const trend = createTrend(
			[10, 12, null, 18, 20].map((value, i) => ({
				timestamp: DAY_MS * (0.5 + i / 8),
				value,
			})),
			DAY_MS,
		);
		const { container } = render(<Sparkline trend={trend} />);
		expect(container.querySelectorAll('path')[1].getAttribute('d')).toBe(
			'M 50,90 L 62.5,74 M 87.5,26 L 100,10',
		);
		expect(trend.partial).toBe(true);
	});
	it('renders flat and changing numeric series with finite coordinates', () => {
		const { container, rerender } = render(
			graph([
				{ timestamp: 1, value: 10 },
				{ timestamp: 2, value: 10 },
			]),
		);

		expect(container.querySelectorAll('path')[1]).toHaveAttribute(
			'd',
			'M 0,50 L 100,50',
		);

		rerender(
			graph([
				{ timestamp: 1, value: 10 },
				{ timestamp: 2, value: 20 },
				{ timestamp: Number.NaN, value: 30 },
			]),
		);

		expect(container.querySelectorAll('path')[1].getAttribute('d')).toBe(
			'M 0,90 L 100,10',
		);
	});

	it('uses a smooth line and a filled area for multi-point series', () => {
		const { container } = render(
			graph([
				{ timestamp: 1, value: 10 },
				{ timestamp: 2, value: 20 },
				{ timestamp: 3, value: 15 },
			]),
		);
		const [area, line] = container.querySelectorAll('path');

		expect(line.getAttribute('d')).toContain(' C ');
		expect(area.getAttribute('fill')).toMatch(/^url\(#sparkline-fill-/);
		expect(area.getAttribute('d')).toMatch(/L 100,110 L 0,110 Z$/);
	});

	it('keeps smoothed paths moving forward with uneven timestamps', () => {
		const { container } = render(
			graph([
				{ timestamp: 0, value: 10 },
				{ timestamp: 1, value: 20 },
				{ timestamp: 4, value: 15 },
			]),
		);
		const linePath = container.querySelectorAll('path')[1].getAttribute('d');
		const controlPointXs = Array.from(
			linePath.matchAll(/C ([\d.]+),[\d.]+ ([\d.]+),[\d.]+ ([\d.]+),[\d.]+/g),
		)
			.flatMap((match) => match.slice(1))
			.map(Number);

		expect(controlPointXs).toEqual(
			[...controlPointXs].sort((left, right) => left - right),
		);
		expect(linePath).toMatch(/^M 0,90 C /);
		expect(linePath).toMatch(/100,50$/);
		expect(linePath).not.toContain('NaN');
	});
});
