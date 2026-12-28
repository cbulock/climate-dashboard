import { useMemo } from 'react';
import styled from 'styled-components';
import PropTypes from 'prop-types';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCaretUp } from '@fortawesome/free-solid-svg-icons';

import useHassState from '../hooks/useHassState';
import { reading } from '../lib/sensors';
import averageHistoryPoints from '../lib/history';
import Sparkline from './ui/Sparkline';
import {
	HiddenText,
	Panel,
	PanelInner,
	PanelTitle,
} from './ui/PanelPrimitives';

const Wrapper = styled(Panel).attrs({
	role: 'region',
	'aria-labelledby': 'wind-heading',
})`
	grid-area: Wind;
`;

const CircleWrapper = styled.div`
	position: relative;
	display: grid;
	place-items: center;
	margin: 0 auto;
	width: min(100%, 30vh);
	@supports (width: 1cqb) {
		width: min(100cqi, 100cqb);
	}
	container-type: inline-size;
	aspect-ratio: 1;
	height: auto;
`;

const DialFace = styled.div`
	position: absolute;
	inset: 0;
	border-radius: 50%;
	overflow: hidden;
`;

const Circle = styled.div`
	position: absolute;
	inset: 0;
	border-radius: 50%;
	background: radial-gradient(
		circle,
		rgba(8, 15, 28, 0.75),
		rgba(6, 11, 20, 1)
	);
	border: 1px solid rgba(255, 255, 255, 0.08);
	box-shadow: inset 0 0 24px rgba(255, 255, 255, 0.04);
	z-index: 0;
`;

const CaretWrapper = styled.div`
	position: absolute;
	top: 0;
	left: 50%;
	height: 100%;
	transform: translate(-50%) rotate(var(--direction));
	transition: transform 1s;
	z-index: 4;

	@media (prefers-reduced-motion: reduce) {
		transition: none;
	}
`;

const CenterReadout = styled.div`
	position: absolute;
	top: 50%;
	left: 50%;
	transform: translate(-50%, -50%);
	width: 52%;
	height: 42%;
	z-index: 3;
`;

const Speed = styled.div`
	display: grid;
	place-items: center;
	font-weight: 900;
	letter-spacing: -0.06em;
	line-height: 1;
	font-size: 3rem;
	@supports (font-size: 1cqi) {
		font-size: min(28cqi, 7rem);
	}
	position: absolute;
	top: 0;
	left: 0;
	width: 100%;
	height: 78%;
`;

const SpeedLabel = styled.p`
	position: absolute;
	bottom: 0;
	left: 50%;
	transform: translateX(-50%);
	font-size: 0.68rem;
	letter-spacing: 0.16em;
	text-transform: uppercase;
	color: var(--text-muted);
	margin: 0;
	line-height: 1;
`;

const DirectionTicks = styled.div`
	position: absolute;
	inset: 0;
	z-index: 1;
`;

const DirectionTick = styled.div`
	position: absolute;
	top: 0;
	left: 50%;
	width: clamp(0.2rem, 0.4vw, 0.35rem);
	height: 100%;
	background: rgba(255, 255, 255, 0.1);
`;

const TickMask = styled.div`
	position: absolute;
	top: 50%;
	left: 50%;
	width: 81%;
	height: 81%;
	transform: translate(-50%, -50%);
	border-radius: 50%;
	background: radial-gradient(
		circle,
		rgba(8, 15, 28, 0.96),
		rgba(6, 11, 20, 0.98)
	);
	box-shadow:
		inset 0 0 18px rgba(255, 255, 255, 0.02),
		0 0 0 0.2rem rgba(6, 11, 20, 0.92);
	z-index: 2;
`;

const WindSparkline = styled(Sparkline)`
	inset: 0;
	width: 100%;
	height: 100%;
	z-index: 3;
`;

const Direction1 = styled(DirectionTick)`
	transform: translate(-50%);
`;
const Direction2 = styled(DirectionTick)`
	transform: translate(-50%) rotate(45deg);
`;
const Direction3 = styled(DirectionTick)`
	transform: translate(-50%) rotate(90deg);
`;
const Direction4 = styled(DirectionTick)`
	transform: translate(-50%) rotate(135deg);
`;

const Caret = styled(FontAwesomeIcon)`
	font-size: 2rem;
	@supports (font-size: 1cqi) {
		font-size: clamp(1.4rem, 16cqi, 3.75rem);
	}
	transform: translateY(-16%);
	filter: drop-shadow(0 0 5px rgba(34, 211, 238, 0.55));
	color: var(--accent-cyan);
`;

const DirectionLabel = styled.p`
	position: absolute;
	display: grid;
	place-items: center;
	margin: 0;
	width: 14%;
	height: 14%;
	border-radius: 999px;
	font-size: 0.95rem;
	@supports (font-size: 1cqi) {
		font-size: clamp(0.7rem, 6cqi, 1.25rem);
	}
	font-weight: 800;
	letter-spacing: 0.08em;
	color: rgba(248, 250, 252, 0.82);
	text-shadow: 0 0 18px rgba(2, 6, 23, 0.75);
	z-index: 5;
`;

const North = styled(DirectionLabel)`
	top: 7%;
	left: 50%;
	transform: translateX(-50%);
`;
const South = styled(DirectionLabel)`
	bottom: 7%;
	left: 50%;
	transform: translateX(-50%);
`;
const East = styled(DirectionLabel)`
	top: 50%;
	right: 7%;
	transform: translateY(-50%);
`;
const West = styled(DirectionLabel)`
	top: 50%;
	left: 7%;
	transform: translateY(-50%);
`;

const WindBody = styled.div`
	container-type: size;
	display: flex;
	justify-content: center;
	flex: 1;
	align-items: center;
	min-height: 0;
`;

const bearings = [
	'North',
	'Northeast',
	'East',
	'Southeast',
	'South',
	'Southwest',
	'West',
	'Northwest',
];

const Wind = ({ history }) => {
	const speed = useHassState('sensor.wind_avg');
	const direction = useHassState('sensor.wind_direction');
	const hasDirection =
		Number.isFinite(direction) && direction >= 0 && direction <= 360;
	const averagedHistory = useMemo(
		() => averageHistoryPoints(history, 15),
		[history],
	);

	return (
		<Wrapper>
			<PanelInner>
				<div>
					<PanelTitle id="wind-heading">Wind</PanelTitle>
				</div>
				<WindBody>
					<CircleWrapper>
						<HiddenText>
							{hasDirection
								? `Wind direction: ${bearings[Math.round(direction / 45) % 8]}, ${direction}°`
								: 'Wind direction unavailable'}
						</HiddenText>
						<North aria-hidden="true">N</North>
						<South aria-hidden="true">S</South>
						<East aria-hidden="true">E</East>
						<West aria-hidden="true">W</West>
						<DialFace>
							<Circle />
							<DirectionTicks>
								<Direction1 />
								<Direction2 />
								<Direction3 />
								<Direction4 />
							</DirectionTicks>
							<TickMask />
							<WindSparkline
								points={averagedHistory}
								color="var(--accent-cyan)"
								opacity={0.09}
							/>
							{hasDirection && (
								<CaretWrapper style={{ '--direction': `${direction}deg` }}>
									<Caret icon={faCaretUp} />
								</CaretWrapper>
							)}
							<CenterReadout>
								<Speed>{reading(speed)}</Speed>
								{Number.isFinite(speed) && <SpeedLabel>MPH</SpeedLabel>}
							</CenterReadout>
						</DialFace>
					</CircleWrapper>
				</WindBody>
			</PanelInner>
		</Wrapper>
	);
};

Wind.propTypes = {
	history: PropTypes.arrayOf(
		PropTypes.shape({
			timestamp: PropTypes.number.isRequired,
			value: PropTypes.number.isRequired,
		}),
	),
};

Wind.defaultProps = {
	history: [],
};

export default Wind;
