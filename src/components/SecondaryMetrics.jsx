import PropTypes from 'prop-types';
import styled from 'styled-components';

import useHassState from '../hooks/useHassState';
import getUvRisk from '../lib/uv';
import { reading } from '../lib/sensors';
import { Panel, PanelInner, Warning } from './ui/PanelPrimitives';
import Sparkline, { trendType } from './ui/Sparkline';

const UV_WARNING_STYLES = {
	high: {
		border: 'rgba(251, 191, 36, 0.55)',
		background: 'rgba(251, 191, 36, 0.14)',
		color: 'var(--accent-amber)',
	},
	'very-high': {
		border: 'rgba(248, 113, 113, 0.55)',
		background: 'rgba(248, 113, 113, 0.14)',
		color: 'var(--accent-red)',
	},
	extreme: {
		border: 'rgba(192, 132, 252, 0.55)',
		background: 'rgba(192, 132, 252, 0.16)',
		color: '#d8b4fe',
	},
};

const UV_CARD_GLOW_STYLES = {
	'very-high': {
		border: 'rgba(248, 113, 113, 0.72)',
		shadow:
			'inset 0 0 24px rgba(248, 113, 113, 0.12), 0 0 12px rgba(248, 113, 113, 0.28)',
	},
	extreme: {
		border: 'rgba(192, 132, 252, 0.82)',
		shadow:
			'inset 0 0 28px rgba(192, 132, 252, 0.18), 0 0 16px rgba(192, 132, 252, 0.38)',
	},
};

const HEAT_GLOW_STYLE = {
	border: 'rgba(248, 113, 113, 0.72)',
	shadow:
		'inset 0 0 24px rgba(248, 113, 113, 0.12), 0 0 12px rgba(248, 113, 113, 0.28)',
};

const compactMetrics =
	'(max-width: 30rem), (min-width: 48rem) and (max-width: 64rem) and (orientation: landscape)';

const Wrapper = styled(Panel).attrs({
	role: 'region',
	'aria-label': 'Pond and UV',
})`
	grid-area: Secondary;
	min-height: 7rem;
`;

const Inner = styled(PanelInner)`
	padding: 0.75rem;
`;

const MetricGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.7rem;
	height: 100%;
`;

const Metric = styled.div`
	position: relative;
	display: flex;
	flex-direction: column;
	justify-content: space-between;
	overflow: hidden;
	min-width: 0;
	padding: 0.7rem 0.85rem;
	@media ${compactMetrics} {
		padding: 0.4rem 0.5rem;
	}
	border: 1px solid rgba(255, 255, 255, 0.06);
	border-radius: var(--radius-lg);
	background: rgba(255, 255, 255, 0.035);
`;

const UvMetric = styled(Metric)`
	border-color: ${({ $riskLevel }) =>
		UV_CARD_GLOW_STYLES[$riskLevel]?.border || 'rgba(255, 255, 255, 0.06)'};
	box-shadow: ${({ $riskLevel }) =>
		UV_CARD_GLOW_STYLES[$riskLevel]?.shadow || 'none'};
`;

const PondMetric = styled(Metric)`
	border-color: ${({ $isHeatWarning }) =>
		$isHeatWarning ? HEAT_GLOW_STYLE.border : 'rgba(255, 255, 255, 0.06)'};
	box-shadow: ${({ $isHeatWarning }) =>
		$isHeatWarning ? HEAT_GLOW_STYLE.shadow : 'none'};
`;

const MetricContent = styled.div`
	position: relative;
	z-index: 1;
	display: flex;
	align-items: flex-end;
	justify-content: space-between;
	gap: 0.5rem;
	height: 100%;
	@media ${compactMetrics} {
		display: grid;
		gap: 0;
		grid-template-rows: auto 1fr;
		${Warning} {
			font-size: 0.65rem;
		}
	}
`;

const Label = styled.h2`
	align-self: flex-start;
	margin: 0;
	font-size: 0.82rem;
	font-weight: 700;
	color: var(--text-secondary);
`;

const LabelGroup = styled.div`
	align-self: flex-start;
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0.2rem;
`;

const UvWarning = styled.span`
	padding: 0.22rem 0.45rem;
	border: 1px solid ${({ $level }) => UV_WARNING_STYLES[$level].border};
	border-radius: 999px;
	background: ${({ $level }) => UV_WARNING_STYLES[$level].background};
	font-size: 0.68rem;
	@media ${compactMetrics} {
		font-size: 0.625rem;
		padding: 0.12rem 0.25rem;
		letter-spacing: 0;
	}
	font-weight: 800;
	line-height: 1;
	text-transform: uppercase;
	letter-spacing: 0.08em;
	color: ${({ $level }) => UV_WARNING_STYLES[$level].color};
`;

const Value = styled.div`
	align-self: flex-end;
	font-size: clamp(2.15rem, 7vw, 3.35rem);
	justify-self: end;
	@media ${compactMetrics} {
		font-size: 1.65rem;
	}
	font-weight: 900;
	line-height: 0.85;
	letter-spacing: -0.05em;
	color: var(--text-primary);
`;

const PondSparkline = styled(Sparkline)`
	z-index: 0;
`;

const UvSparkline = styled(Sparkline)`
	z-index: 0;
`;

const UpdatedWrapper = styled(Wrapper)`
	background: none;
	border: none;
	box-shadow: none;
	backdrop-filter: none;
	overflow: visible;
	border-radius: 0;
	${Inner} {
		padding: 0;
	}
	${Metric} {
		padding: 0.65rem 1.1rem 0.5rem;
		border-radius: var(--radius-xl);
		background: linear-gradient(180deg, #162337, #0e1b2c);
		display: grid;
		grid-template-rows: 1fr 22%;
		grid-template-columns: minmax(0, 1fr);
		row-gap: 0.25rem;
	}
	${Metric}[data-heat-warning=true],${Metric}[data-uv-risk="very-high"] {
		background: #231e2a;
	}
	${MetricContent} {
		grid-row: 1;
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-rows: auto 1fr;
		align-items: center;
		gap: 0 0.9rem;
	}
	${LabelGroup} {
		display: contents;
	}
	${Label} {
		grid-row: 1;
		grid-column: 1/-1;
		font-size: clamp(1rem, 3.5vw, 1.4rem);
	}
	${Value} {
		grid-row: 2;
		grid-column: 1;
		align-self: center;
		font-size: clamp(2rem, 7.6vw, 3.25rem);
	}
	${UvWarning}, ${Warning} {
		grid-row: 2;
		grid-column: 2;
		align-self: center;
		font-size: clamp(0.85rem, 3.5vw, 1.35rem);
		letter-spacing: 0;
		line-height: 1.1;
		text-transform: none;
		padding: 0;
		background: none;
		border: none;
	}
	${PondSparkline},${UvSparkline} {
		position: relative;
		grid-row: 2;
		grid-column: 1;
	}
	@media (max-width: 32rem), (max-height: 48rem) {
		${Metric} {
			padding: 0.4rem 0.75rem;
		}
		${MetricContent} {
			gap: 0 0.5rem;
		}
		${Label} {
			font-size: 1rem;
		}
		${Value} {
			font-size: 1.85rem;
		}
		${Warning}, ${UvWarning} {
			font-size: 0.85rem;
		}
	}
`;
const SecondaryMetrics = ({ trends, classic }) => {
	const Container = classic ? Wrapper : UpdatedWrapper;
	const pondTempRaw = useHassState('sensor.pond_temp', false);
	const uvIndex = useHassState('sensor.uv_index');
	const uvRisk = getUvRisk(uvIndex);
	const pondWarning =
		Math.round(pondTempRaw) === 90 ? `High · ${pondTempRaw}°` : 'High';

	return (
		<Container>
			<Inner>
				<MetricGrid>
					<PondMetric
						$isHeatWarning={pondTempRaw > 90}
						data-heat-warning={pondTempRaw > 90 ? 'true' : 'false'}
					>
						<PondSparkline
							highlight={!classic}
							trend={trends['sensor.pond_temp']}
							color="var(--accent-cyan)"
							opacity={0.18}
						/>
						<MetricContent>
							<LabelGroup>
								<Label>Pond</Label>
								{pondTempRaw > 90 && (
									<Warning>
										{classic ? 'High temperature' : pondWarning}
									</Warning>
								)}
							</LabelGroup>
							<Value>{reading(pondTempRaw, '°')}</Value>
						</MetricContent>
					</PondMetric>
					<UvMetric
						$riskLevel={uvRisk?.level}
						data-uv-risk={uvRisk?.level || 'normal'}
					>
						<UvSparkline
							highlight={!classic}
							trend={trends['sensor.uv_index']}
							color="var(--accent-amber)"
							opacity={0.18}
						/>
						<MetricContent>
							<LabelGroup>
								<Label>UV index</Label>
								{uvRisk && (
									<UvWarning $level={uvRisk.level}>
										{classic ? uvRisk.label : uvRisk.label.replace(' UV', '')}
									</UvWarning>
								)}
							</LabelGroup>
							<Value>{reading(uvIndex)}</Value>
						</MetricContent>
					</UvMetric>
				</MetricGrid>
			</Inner>
		</Container>
	);
};

SecondaryMetrics.propTypes = {
	classic: PropTypes.bool.isRequired,
	trends: PropTypes.objectOf(trendType).isRequired,
};
export default SecondaryMetrics;
