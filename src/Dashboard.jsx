import { useMemo } from 'react';
import PropTypes from 'prop-types';
import styled, { css } from 'styled-components';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faDroplet, faHotTubPerson } from '@fortawesome/free-solid-svg-icons';

import useSubscribe from './hooks/useSubscribe';
import useHassState from './hooks/useHassState';
import useHassHistory from './hooks/useHassHistory';
import { isHotTubEnabled } from './lib/env';
import { smoothHistoryPoints } from './lib/history';
import { HISTORY_ENTITY_IDS, reading } from './lib/sensors';

import Levels from './components/Levels';
import SecondaryMetrics from './components/SecondaryMetrics';
import Wind from './components/Wind';
import Sparkline from './components/ui/Sparkline';
import {
	AccentBadge,
	HiddenText,
	Warning,
	Panel,
	PanelInner,
	PanelTitle,
} from './components/ui/PanelPrimitives';

const Shell = styled.div`
	display: flex;
	flex-direction: column;
	height: 100vh;
	height: 100dvh;
`;

const Status = styled.div`
	&:not(:empty) {
		background: #382c19;
		color: #ffdf96;
		padding: 0.45rem 0.8rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
	}
`;

const Main = styled.main`
	display: grid;
	flex: 1;
	min-height: 0;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	grid-template-areas:
		'Outdoors Outdoors' 'Indoors Indoors' 'Levels Wind'
		${({ $showHotTub }) =>
			$showHotTub && "'HotTub HotTub'"} 'Secondary Secondary';
	grid-template-rows:
		repeat(2, minmax(10.5rem, 1fr)) minmax(16rem, 1.5fr)
		${({ $showHotTub }) => $showHotTub && '4.75rem'} minmax(7rem, 0.55fr);
	gap: 0.7rem;
	padding: 0.7rem;

	@media (min-width: 48rem) and (orientation: landscape) {
		grid-template-areas:
			'Outdoors Indoors' 'Levels Wind'
			${({ $showHotTub }) =>
				$showHotTub ? "'HotTub Secondary'" : "'Secondary Secondary'"};
		grid-template-rows: minmax(10.5rem, 1fr) minmax(16rem, 1.25fr) minmax(
				7rem,
				0.52fr
			);
	}
	@media (max-width: 28rem), (max-height: 42rem) {
		padding: 0.45rem;
		gap: 0.45rem;
	}
`;

const heatWarningGlow = css`
	border-color: rgba(248, 113, 113, 0.72);
	box-shadow:
		inset 0 0 34px rgba(248, 113, 113, 0.12),
		0 0 14px rgba(248, 113, 113, 0.3);
`;

const ClimatePanel = styled(Panel)`
	grid-area: ${({ $area }) => $area};
	${({ $isHeatWarning }) => $isHeatWarning && heatWarningGlow}
`;

const ClimateHeader = styled.div`
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 0.6rem;
`;
const ClimateMeta = styled.div`
	display: flex;
	flex-direction: column;
	gap: 0.25rem;
`;
const Details = styled.div`
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.15rem 0.75rem;
`;
const HistoryLabel = styled.span`
	font-size: 0.75rem;
	color: var(--text-muted);
	font-weight: 600;
`;
const HumidityBadge = styled(AccentBadge)`
	font-size: 1.5rem;
	font-weight: 700;
	padding: 0.5rem 0.9rem;
	@media (max-width: 24rem) {
		font-size: 1.2rem;
		padding: 0.4rem 0.65rem;
	}
`;
const HumidityIcon = styled(FontAwesomeIcon)`
	font-size: 1.2rem;
	color: var(--accent-cyan);
`;
const TrendFrame = styled.div`
	position: relative;
	display: grid;
	place-items: center;
	flex: 1;
	min-height: 0;
	container-type: size;
`;
const HeroMetric = styled.div`
	position: relative;
	font-size: min(23vw, 13vh);
	@supports (font-size: 1cqb) {
		font-size: min(94cqb, 43cqi, 20rem);
	}
	font-weight: 900;
	line-height: 1;
	letter-spacing: -0.06em;
`;
const ClimateSparkline = styled(Sparkline)`
	inset: 0 auto 0 -1rem;
	width: calc(100% + 2rem);
`;
const HotTub = styled(Panel)`
	grid-area: HotTub;
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 0 1.5rem;
	background: linear-gradient(
		110deg,
		rgba(251, 191, 36, 0.09),
		rgba(255, 255, 255, 0.03)
	);
	.hot-tub-icon {
		color: var(--accent-amber);
		margin-right: 0.6rem;
	}
	strong {
		font-size: clamp(2rem, 6vw, 3rem);
		letter-spacing: -0.05em;
	}
`;

const Climate = ({ area, title, temperature, humidity, threshold, points }) => {
	const trend = useMemo(() => smoothHistoryPoints(points, 15), [points]);
	const warning = temperature > threshold;
	const heading = `${area}-heading`;
	return (
		<ClimatePanel
			$area={area}
			aria-labelledby={heading}
			$isHeatWarning={warning}
			data-heat-warning={warning}
		>
			<PanelInner>
				<ClimateHeader>
					<ClimateMeta>
						<PanelTitle id={heading}>{title}</PanelTitle>
						<Details>
							{trend.length > 1 && <HistoryLabel>24h trend</HistoryLabel>}
							{warning && <Warning>High temperature</Warning>}
						</Details>
					</ClimateMeta>
					<HumidityBadge>
						<HiddenText>Humidity </HiddenText>
						{Number.isFinite(humidity) && <HumidityIcon icon={faDroplet} />}
						{reading(humidity, '%')}
					</HumidityBadge>
				</ClimateHeader>
				<TrendFrame>
					<ClimateSparkline
						points={trend}
						color={
							area === 'Outdoors' ? 'var(--accent-cyan)' : 'var(--accent-amber)'
						}
						opacity={0.23}
					/>
					<HeroMetric>{reading(temperature, '°')}</HeroMetric>
				</TrendFrame>
			</PanelInner>
		</ClimatePanel>
	);
};

Climate.propTypes = {
	area: PropTypes.string.isRequired,
	title: PropTypes.string.isRequired,
	temperature: PropTypes.number,
	humidity: PropTypes.number,
	threshold: PropTypes.number.isRequired,
	points: PropTypes.arrayOf(
		PropTypes.shape({ timestamp: PropTypes.number, value: PropTypes.number }),
	),
};

Climate.defaultProps = { temperature: null, humidity: null, points: undefined };

const statusText = {
	connecting: 'Connecting to Home Assistant…',
	offline: 'Offline · Reconnecting…',
	auth: 'Home Assistant authentication failed',
};

const Dashboard = () => {
	const status = useSubscribe();
	const showHotTub = isHotTubEnabled();
	const history = useHassHistory(HISTORY_ENTITY_IDS);
	const outdoor = useHassState('sensor.outdoor_temp', false);
	const indoor = useHassState('sensor.main_floor_temp', false);
	const outdoorHumidity = useHassState('sensor.outdoor_humidity');
	const indoorHumidity = useHassState('sensor.main_floor_humidity');
	const hotTubTemp = useHassState('sensor.hot_tub_temp');

	return (
		<Shell>
			<Status role="status">
				{statusText[status?.phase]}
				{status?.lastUpdate &&
					` · Last updated ${new Date(status.lastUpdate).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`}
			</Status>
			<Main $showHotTub={showHotTub}>
				<HiddenText as="h1">Home climate</HiddenText>
				<Climate
					area="Outdoors"
					title="Outdoor Climate"
					temperature={outdoor}
					humidity={outdoorHumidity}
					threshold={100}
					points={history['sensor.outdoor_temp']}
				/>
				<Climate
					area="Indoors"
					title="Main Floor Climate"
					temperature={indoor}
					humidity={indoorHumidity}
					threshold={80}
					points={history['sensor.main_floor_temp']}
				/>
				<Levels />
				<Wind history={history['sensor.wind_avg']} />
				{showHotTub && (
					<HotTub aria-labelledby="hot-tub-heading">
						<PanelTitle id="hot-tub-heading">
							<FontAwesomeIcon className="hot-tub-icon" icon={faHotTubPerson} />
							Hot tub
						</PanelTitle>
						<strong>{reading(hotTubTemp, '°')}</strong>
					</HotTub>
				)}
				<SecondaryMetrics history={history} />
			</Main>
		</Shell>
	);
};

export default Dashboard;
