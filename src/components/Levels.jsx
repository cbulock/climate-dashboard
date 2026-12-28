import PropTypes from 'prop-types';
import styled from 'styled-components';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faDroplet } from '@fortawesome/free-solid-svg-icons';

import useHassState from '../hooks/useHassState';
import { reading } from '../lib/sensors';
import { Panel, PanelInner, PanelTitle } from './ui/PanelPrimitives';

const Wrapper = styled(Panel).attrs({
	role: 'region',
	'aria-labelledby': 'levels-heading',
})`
	grid-area: Levels;
	container-type: inline-size;
`;

const Level = styled.div`
	display: grid;
	grid-template-columns: minmax(2rem, 3rem) 1fr auto;
	align-items: center;
	flex: 1;
	gap: 0.5rem;
	padding: 0.35rem 0.65rem;
	border-radius: var(--radius-lg);
	background: rgba(255, 255, 255, 0.04);
	border: 1px solid rgba(255, 255, 255, 0.06);
`;

const LevelsList = styled.div`
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 0.7rem;
`;

const LevelItem = styled.div`
	margin: 0;
	font-size: 1.25rem;
	@supports (font-size: 1cqi) {
		font-size: clamp(1rem, 8cqi, 1.8rem);
	}
`;

const Label = styled(LevelItem)`
	display: grid;
	place-items: center;
	min-height: 2.5rem;
	border-radius: 0.95rem;
	font-weight: 900;
	color: var(--bg-base);
	background: linear-gradient(135deg, #f8fafc, #cbd5e1);
	min-width: 2rem;
	padding: 0 0.25rem;
`;
const Temp = styled(LevelItem)`
	font-weight: 800;
	color: var(--text-primary);
`;
const Humidity = styled(LevelItem)`
	display: inline-flex;
	align-items: center;
	gap: 0.2rem;
	font-size: 1.05rem;
	@supports (font-size: 1cqi) {
		font-size: clamp(1rem, 6.75cqi, 1.5rem);
	}
	justify-self: end;
	color: var(--text-secondary);
`;

const HumidityIcon = styled(FontAwesomeIcon)`
	font-size: 0.8rem;
	color: var(--accent-cyan);
`;

const Inner = styled(PanelInner)`
	@media (max-width: 32rem) {
		padding: 0.75rem;
		${Level} {
			grid-template-columns: auto 1fr;
			gap: 0 0.25rem;
			padding: 0.2rem 0.45rem;
		}
		${Label} {
			grid-row: span 2;
		}
		${Temp}, ${Humidity} {
			justify-self: end;
		}
		${Temp} {
			font-size: 1.25rem;
			align-self: end;
		}
		${Humidity} {
			font-size: 0.9rem;
			align-self: start;
		}
	}
`;

const UpdatedInner = styled(Inner)`
	gap: 0.35rem;
	${PanelTitle} {
		font-size: clamp(1.05rem, 3.7vw, 1.45rem);
	}
	${LevelsList} {
		gap: 0;
	}
	${Level} {
		padding: 0;
		gap: 0.5rem;
		grid-template-columns: 1fr auto auto;
		background: none;
		border: 0;
		border-top: 1px solid var(--panel-border);
		border-radius: 0;
	}
	${Label} {
		display: block;
		background: none;
		color: var(--text-secondary);
		padding: 0;
		min-height: auto;
		font-size: clamp(0.85rem, 6cqi, 1.2rem);
		font-weight: 650;
	}
	${Temp} {
		font-size: clamp(1.25rem, 10cqi, 2rem);
		letter-spacing: -0.04em;
	}
	${Humidity} {
		font-size: clamp(0.85rem, 6.2cqi, 1.25rem);
		min-width: 3.5em;
		justify-content: flex-end;
	}
	@media (max-width: 32rem) {
		${Level} {
			grid-template-columns: 1fr auto;
			gap: 0 0.25rem;
		}
		${Label} {
			font-size: clamp(0.72rem, 8cqi, 1rem);
		}
		${Humidity} {
			min-width: auto;
		}
	}
	@media (max-width: 23rem) {
		${Level} {
			grid-template-columns: 1fr;
			justify-items: start;
		}
		${Label} {
			grid-row: auto;
		}
		${Temp},${Humidity} {
			justify-self: start;
		}
	}
`;
const Levels = ({ classic }) => {
	const Body = classic ? Inner : UpdatedInner;
	const upstairsTemp = useHassState('sensor.upstairs_temp');
	const upstairsHumidity = useHassState('sensor.upstairs_humidity');
	const mainFloorTemp = useHassState('sensor.main_floor_temp');
	const mainFloorHumidity = useHassState('sensor.main_floor_humidity');
	const basementTemp = useHassState('sensor.basement_temp');
	const basementHumidity = useHassState('sensor.basement_humidity');

	return (
		<Wrapper>
			<Body>
				<div>
					<PanelTitle id="levels-heading">Home levels</PanelTitle>
				</div>
				<LevelsList>
					<Level>
						<Label>{classic ? '2' : 'Upstairs'}</Label>
						<Temp>{reading(upstairsTemp, '°')}</Temp>
						<Humidity>
							{Number.isFinite(upstairsHumidity) && (
								<HumidityIcon icon={faDroplet} />
							)}
							{reading(upstairsHumidity, '%')}
						</Humidity>
					</Level>
					<Level>
						<Label>{classic ? '1' : 'Main'}</Label>
						<Temp>{reading(mainFloorTemp, '°')}</Temp>
						<Humidity>
							{Number.isFinite(mainFloorHumidity) && (
								<HumidityIcon icon={faDroplet} />
							)}
							{reading(mainFloorHumidity, '%')}
						</Humidity>
					</Level>
					<Level>
						<Label>{classic ? 'B' : 'Basement'}</Label>
						<Temp>{reading(basementTemp, '°')}</Temp>
						<Humidity>
							{Number.isFinite(basementHumidity) && (
								<HumidityIcon icon={faDroplet} />
							)}
							{reading(basementHumidity, '%')}
						</Humidity>
					</Level>
				</LevelsList>
			</Body>
		</Wrapper>
	);
};

Levels.propTypes = { classic: PropTypes.bool.isRequired };
export default Levels;
