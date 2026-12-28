import { memo, useId } from 'react';

import PropTypes from 'prop-types';
import styled from 'styled-components';

const Svg = styled.svg`
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	overflow: visible;
	pointer-events: none;
`;

export const trendType = PropTypes.shape({
	segments: PropTypes.arrayOf(
		PropTypes.arrayOf(
			PropTypes.shape({
				timestamp: PropTypes.number.isRequired,
				value: PropTypes.number.isRequired,
			}),
		),
	).isRequired,
	start: PropTypes.number.isRequired,
	end: PropTypes.number.isRequired,
	low: PropTypes.number.isRequired,
	high: PropTypes.number.isRequired,
	span: PropTypes.number.isRequired,
	partial: PropTypes.bool.isRequired,
	hasEndpoint: PropTypes.bool.isRequired,
});

const createSmoothPath = (points) => {
	if (points.length === 2) {
		return `M ${points[0].x},${points[0].y} L ${points[1].x},${points[1].y}`;
	}

	const widths = points
		.slice(0, -1)
		.map((point, index) => points[index + 1].x - point.x);
	const slopes = widths.map(
		(width, index) => (points[index + 1].y - points[index].y) / width,
	);
	const tangents = points.map((point, index) => {
		if (index === 0) return slopes[0];
		if (index === points.length - 1) return slopes[slopes.length - 1];

		const previousSlope = slopes[index - 1];
		const nextSlope = slopes[index];

		if (
			previousSlope === 0 ||
			nextSlope === 0 ||
			Math.sign(previousSlope) !== Math.sign(nextSlope)
		) {
			return 0;
		}

		const previousWidth = widths[index - 1];
		const nextWidth = widths[index];
		const previousWeight = 2 * nextWidth + previousWidth;
		const nextWeight = nextWidth + 2 * previousWidth;

		return (
			(previousWeight + nextWeight) /
			(previousWeight / previousSlope + nextWeight / nextSlope)
		);
	});

	return points.slice(1).reduce((path, next, index) => {
		const point = points[index];
		const width = next.x - point.x;
		const controlOffset = width / 3;

		return `${path} C ${point.x + controlOffset},${
			point.y + (tangents[index] * width) / 3
		} ${next.x - controlOffset},${
			next.y - (tangents[index + 1] * width) / 3
		} ${next.x},${next.y}`;
	}, `M ${points[0].x},${points[0].y}`);
};

const Sparkline = ({
	className,
	color = 'var(--accent-cyan)',
	opacity = 0.22,
	trend,
	highlight = false,
}) => {
	const gradientId = `sparkline-fill-${useId().replace(/:/g, '')}`;
	if (!trend?.segments.length) return null;
	const { segments, start, end, low, high, span } = trend;
	const center = (low + high) / 2;
	const paths = segments.map((segment) => {
		const normalized = segment.map(({ timestamp, value }) => ({
			x: (100 * (timestamp - start)) / (end - start),
			y: span === 0 ? 50 : 50 - (80 * (value - center)) / span,
		}));
		const path = createSmoothPath(normalized);
		const last = normalized[normalized.length - 1];
		return {
			last,
			path,
			area: `${path} L ${last.x},110 L ${normalized[0].x},110 Z`,
		};
	});
	const linePath = paths.map((p) => p.path).join(' ');
	const areaPath = paths.map((p) => p.area).join(' ');
	const { last } = paths[paths.length - 1];
	return (
		<Svg
			className={className}
			viewBox="0 0 100 100"
			preserveAspectRatio="none"
			aria-hidden="true"
			focusable="false"
		>
			<defs>
				<linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
					<stop
						offset="0%"
						stopColor={color}
						stopOpacity={Math.min(opacity + 0.04, 0.22)}
					/>
					<stop
						offset="100%"
						stopColor={color}
						stopOpacity={highlight ? 0 : 0.02}
					/>
				</linearGradient>
			</defs>
			<path d={areaPath} fill={`url(#${gradientId})`} stroke="none" />
			<path
				d={linePath}
				fill="none"
				stroke={color}
				strokeOpacity={highlight ? 1 : opacity}
				strokeWidth={highlight ? 3 : 1.5}
				strokeLinecap="round"
				strokeLinejoin="round"
				vectorEffect="non-scaling-stroke"
			/>
			{highlight && trend.hasEndpoint && (
				<path
					d={`M ${last.x},${last.y} l 0.001,0`}
					fill="none"
					stroke={color}
					strokeWidth="8"
					strokeLinecap="round"
					vectorEffect="non-scaling-stroke"
				/>
			)}
		</Svg>
	);
};

Sparkline.propTypes = {
	className: PropTypes.string,
	color: PropTypes.string,
	opacity: PropTypes.number,
	trend: trendType,
	highlight: PropTypes.bool,
};

Sparkline.defaultProps = {
	className: undefined,
	color: undefined,
	opacity: undefined,
	trend: undefined,
	highlight: false,
};

export default memo(Sparkline);
