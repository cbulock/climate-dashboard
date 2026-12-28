import { useContext, useEffect, useRef, useState } from 'react';

import { EntitiesContext } from '../context/Entities';
import { numericState } from '../lib/sensors';

const HOUR_IN_MS = 60 * 60 * 1000;
const PRUNE_INTERVAL_MS = 5 * 60 * 1000;

const normalizeHistory = (history, entityIds, cutoff) =>
	Object.fromEntries(
		entityIds
			.map((entityId) => {
				const uniquePoints = new Map();
				let startValue;
				let startValueTimestamp = Number.NEGATIVE_INFINITY;

				(history?.[entityId] || []).forEach((state) => {
					const timestamp = Number(state.lu ?? state.lc) * 1000;
					const value = numericState(state.s);

					if (!Number.isFinite(timestamp)) {
						return;
					}

					if (timestamp < cutoff && timestamp > startValueTimestamp) {
						startValue = value;
						startValueTimestamp = timestamp;
					} else if (timestamp >= cutoff) {
						uniquePoints.set(timestamp, { timestamp, value });
					}
				});

				if (startValue !== undefined && !uniquePoints.has(cutoff)) {
					uniquePoints.set(cutoff, {
						timestamp: cutoff,
						value: startValue,
					});
				}

				const points = Array.from(uniquePoints.values()).sort(
					(left, right) => left.timestamp - right.timestamp,
				);

				return [entityId, points];
			})
			.filter(([, points]) => points.length > 0),
	);

const mergeHistoryResponse = (
	normalizedHistory,
	currentHistory,
	entities,
	entityIds,
	requestEnd,
) =>
	Object.fromEntries(
		entityIds
			.map((entityId) => {
				// A missing series cannot backfill a connection gap.
				const restored =
					normalizedHistory[entityId] || currentHistory[entityId] || [];
				const uniquePoints = new Map(
					restored.map((point) => [point.timestamp, point]),
				);

				(currentHistory[entityId] || [])
					.filter((point) => point.timestamp > requestEnd)
					.forEach((point) => uniquePoints.set(point.timestamp, point));

				const entity = entities[entityId];
				const currentValue = numericState(entity?.state);
				const currentTimestamp = Date.parse(
					entity?.last_updated || entity?.last_changed,
				);

				if (
					entity &&
					(!Number.isFinite(currentTimestamp) || currentTimestamp <= requestEnd)
				) {
					uniquePoints.set(requestEnd, {
						timestamp: requestEnd,
						value: currentValue,
					});
				}

				const points = Array.from(uniquePoints.values()).sort(
					(left, right) => left.timestamp - right.timestamp,
				);

				return [entityId, points];
			})
			.filter(([, points]) => points.length > 0),
	);

const appendLiveStates = (
	history,
	entities,
	entityIds,
	cutoff,
	previous,
	disconnectedAt,
) => {
	let changed = false;
	const nextHistory = { ...history };

	entityIds.forEach((entityId) => {
		const entity = entities[entityId];
		if (!disconnectedAt && entity === previous?.[entityId]) return;
		const timestamp = disconnectedAt
			? Date.now()
			: Date.parse(entity?.last_updated || entity?.last_changed) || Date.now();
		const value = numericState(entity?.state);

		if (!entity && !history[entityId]) return;
		if (timestamp < cutoff) return;

		const currentPoints = history[entityId] || [];
		// Keep one earlier state to anchor the left edge as the window advances.
		const retainedPoints = currentPoints.filter(
			(point, index) =>
				point.timestamp !== timestamp &&
				(point.timestamp >= cutoff ||
					!currentPoints[index + 1] ||
					currentPoints[index + 1].timestamp > cutoff),
		);
		const lastPoint = currentPoints[currentPoints.length - 1];
		if (
			disconnectedAt &&
			lastPoint &&
			lastPoint.timestamp < timestamp &&
			disconnectedAt < timestamp
		) {
			retainedPoints.push({
				timestamp: Math.max(
					disconnectedAt,
					(lastPoint.timestamp + timestamp) / 2,
				),
				value: null,
			});
		}

		if (
			!disconnectedAt &&
			lastPoint?.timestamp === timestamp &&
			lastPoint?.value === value &&
			retainedPoints.length === currentPoints.length - 1
		) {
			return;
		}

		nextHistory[entityId] = [...retainedPoints, { timestamp, value }].sort(
			(left, right) => left.timestamp - right.timestamp,
		);
		changed = true;
	});

	return changed ? nextHistory : history;
};

const pruneHistory = (history, entities, entityIds, cutoff, now) => {
	let changed = false;
	const nextHistory = {};

	entityIds.forEach((entityId) => {
		const points = history[entityId] || [];
		const retainedPoints = points.filter((point) => point.timestamp >= cutoff);
		const boundaryPoints = points.filter((point) => point.timestamp < cutoff);
		const boundaryPoint = boundaryPoints[boundaryPoints.length - 1];
		const uniquePoints = new Map(
			retainedPoints.map((point) => [point.timestamp, point]),
		);

		if (boundaryPoint && !uniquePoints.has(cutoff)) {
			uniquePoints.set(cutoff, {
				timestamp: cutoff,
				value: boundaryPoint.value,
			});
		}

		const currentValue = numericState(entities[entityId]?.state);

		if (Number.isFinite(currentValue) && uniquePoints.size > 0) {
			uniquePoints.set(now, { timestamp: now, value: currentValue });
		}

		const nextPoints = Array.from(uniquePoints.values()).sort(
			(left, right) => left.timestamp - right.timestamp,
		);

		if (
			nextPoints.length !== points.length ||
			nextPoints.some(
				(point, index) =>
					point.timestamp !== points[index]?.timestamp ||
					point.value !== points[index]?.value,
			)
		) {
			changed = true;
		}

		if (nextPoints.length > 0) nextHistory[entityId] = nextPoints;
	});

	return changed ? nextHistory : history;
};

const useHassHistory = (entityIds, hours = 24) => {
	const { connection, entities } = useContext(EntitiesContext);
	const [history, setHistory] = useState({});
	const entitiesRef = useRef();
	const offlineSince = useRef();
	const windowLength = hours * HOUR_IN_MS;

	useEffect(() => {
		if (!connection) return undefined;

		let isActive = true;
		let requestId = 0;

		const loadHistory = async () => {
			const currentRequestId = requestId + 1;
			requestId = currentRequestId;
			const endTime = new Date();
			const startTime = new Date(endTime.getTime() - windowLength);

			try {
				const response = await connection.sendMessagePromise({
					type: 'history/history_during_period',
					start_time: startTime.toISOString(),
					end_time: endTime.toISOString(),
					entity_ids: entityIds,
					minimal_response: true,
					no_attributes: true,
					significant_changes_only: true,
				});

				if (isActive && currentRequestId === requestId) {
					const normalizedHistory = normalizeHistory(
						response,
						entityIds,
						startTime.getTime(),
					);

					setHistory((current) =>
						mergeHistoryResponse(
							normalizedHistory,
							current,
							entitiesRef.current,
							entityIds,
							endTime.getTime(),
						),
					);
				}
			} catch {
				// Live values and previously loaded history remain usable.
			}
		};

		loadHistory();
		connection.addEventListener('ready', loadHistory);

		return () => {
			isActive = false;
			connection.removeEventListener('ready', loadHistory);
		};
	}, [connection, entityIds, windowLength]);

	useEffect(() => {
		if (!connection) {
			if (entitiesRef.current && !offlineSince.current)
				offlineSince.current = Date.now();
			return;
		}
		const disconnectedAt = offlineSince.current;
		offlineSince.current = undefined;
		const previous = entitiesRef.current;
		entitiesRef.current = entities;
		const cutoff = Date.now() - windowLength;

		setHistory((current) =>
			appendLiveStates(
				current,
				entities,
				entityIds,
				cutoff,
				previous,
				disconnectedAt,
			),
		);
	}, [connection, entities, entityIds, windowLength]);

	useEffect(() => {
		if (!connection) return undefined;
		const intervalId = setInterval(() => {
			const now = Date.now();
			const cutoff = now - windowLength;
			setHistory((current) =>
				pruneHistory(current, entitiesRef.current, entityIds, cutoff, now),
			);
		}, PRUNE_INTERVAL_MS);

		return () => clearInterval(intervalId);
	}, [connection, entityIds, windowLength]);

	return history;
};

export default useHassHistory;
