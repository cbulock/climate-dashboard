export const HISTORY_ENTITY_IDS = [
	'sensor.pond_temp',
	'sensor.uv_index',
	'sensor.outdoor_temp',
	'sensor.main_floor_temp',
	'sensor.wind_avg',
];

export const dashboardSensors = (showHotTub) => [
	...HISTORY_ENTITY_IDS,
	'sensor.outdoor_humidity',
	'sensor.main_floor_humidity',
	'sensor.upstairs_temp',
	'sensor.upstairs_humidity',
	'sensor.basement_temp',
	'sensor.basement_humidity',
	'sensor.wind_direction',
	...(showHotTub ? ['sensor.hot_tub_temp'] : []),
];

export const numericState = (state) => {
	if (typeof state !== 'number' && (typeof state !== 'string' || !state.trim()))
		return null;
	const value = Number(state);
	return Number.isFinite(value) ? value : null;
};

export const reading = (value, unit = '') =>
	Number.isFinite(value) ? `${Math.round(value)}${unit}` : '—';

// subscribe_entities sends a snapshot, then compact additions, changes and removals.
// Only state and its timestamp affect these readouts and their trends.
export const applySensorUpdates = (previous, updates, ids) => {
	let next = previous;
	ids.forEach((id) => {
		const current = previous[id];
		if (updates.r?.includes(id)) {
			if (current) {
				if (next === previous) next = { ...previous };
				delete next[id];
			}
			return;
		}
		const patch = updates.a?.[id] ?? updates.c?.[id]?.['+'];
		if (patch?.s === undefined) return;
		const state = patch.s;
		const time = patch.lu ?? patch.lc;
		const lastUpdated = Number.isFinite(time)
			? new Date(time * 1000).toISOString()
			: undefined;
		if (
			current &&
			current.state === state &&
			current.last_updated === lastUpdated
		)
			return;
		if (next === previous) next = { ...previous };
		next[id] = { state, last_updated: lastUpdated };
	});
	return next;
};
