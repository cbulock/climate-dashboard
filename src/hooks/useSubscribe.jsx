import { useContext, useEffect, useState } from 'react';
import {
	createConnection,
	createLongLivedTokenAuth,
	ERR_INVALID_AUTH,
} from 'home-assistant-js-websocket';

import { EntitiesContext } from '../context/Entities';
import getHassConfig, { isHotTubEnabled } from '../lib/env';
import { applySensorUpdates, dashboardSensors } from '../lib/sensors';

const STARTUP_TIMEOUT = 20000;
const IDLE_INTERVAL = 60000;
const PING_TIMEOUT = 15000;

const useSubscribe = () => {
	const { setConnection, setEntities } = useContext(EntitiesContext);
	const { url, token } = getHassConfig();
	const showHotTub = isHotTubEnabled();
	const [status, setStatus] = useState({ phase: 'connecting' });

	useEffect(() => {
		const ids = dashboardSensors(showHotTub);
		let active = true;
		let timer;
		let connection;
		let delay = 1000;
		let lastUpdate;

		const connect = async () => {
			let socket;
			let snapshot;
			let finished = false;

			const retry = (error) => {
				if (!active || finished) return;
				finished = true;
				clearTimeout(timer);
				// Own the retry loop so startup and disconnects use the same backoff.
				socket?.close();
				setConnection(null);
				if (error === ERR_INVALID_AUTH) {
					setStatus({ phase: 'auth', lastUpdate });
					return;
				}
				setStatus({ phase: 'offline', lastUpdate });
				timer = setTimeout(connect, delay);
				delay = Math.min(delay * 2, 30000);
			};

			// A sleeping tablet can lose its network without a WebSocket close event.
			// Check the connection only if the sensors have gone quiet.
			const ping = async () => {
				timer = setTimeout(retry, PING_TIMEOUT);
				try {
					await socket.ping();
					if (!active || finished) return;
					clearTimeout(timer);
					timer = setTimeout(ping, IDLE_INTERVAL);
				} catch {
					retry();
				}
			};

			timer = setTimeout(retry, STARTUP_TIMEOUT);
			try {
				const auth = createLongLivedTokenAuth(url, token);
				socket = await createConnection({ auth });
				if (!active || finished) {
					socket.close();
					return;
				}
				connection = socket;
				socket.addEventListener('disconnected', retry);
				await socket.subscribeMessage(
					(updates) => {
						if (!active || finished) return;
						const first = !snapshot;
						const next = applySensorUpdates(snapshot || {}, updates, ids);
						if (snapshot === next) return;
						snapshot = next;
						lastUpdate = Date.now();
						clearTimeout(timer);
						timer = setTimeout(ping, IDLE_INTERVAL);
						setEntities(snapshot);
						if (first) {
							delay = 1000;
							setConnection(socket);
							setStatus({ phase: 'live' });
						}
					},
					{ type: 'subscribe_entities', entity_ids: ids },
				);
			} catch (error) {
				retry(error);
			}
		};

		connect();
		return () => {
			active = false;
			clearTimeout(timer);
			connection?.close();
			setConnection(null);
		};
	}, [setConnection, setEntities, url, token, showHotTub]);

	return status;
};

export default useSubscribe;
