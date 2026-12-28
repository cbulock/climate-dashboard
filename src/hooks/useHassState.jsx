import { useContext } from 'react';

import { EntitiesContext } from '../context/Entities';
import { numericState } from '../lib/sensors';

const useHassState = (entity, roundNumeric = true) => {
	const { entities } = useContext(EntitiesContext);
	const state = entities[entity]?.state;

	const number = numericState(state);
	if (number === null) return entity.startsWith('sensor.') ? null : state;
	return roundNumeric ? Math.round(number) : number;
};

export default useHassState;
