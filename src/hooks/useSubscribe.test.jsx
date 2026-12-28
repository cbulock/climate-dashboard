import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	createConnection,
	ERR_INVALID_AUTH,
} from 'home-assistant-js-websocket';
import { EntitiesContext } from '../context/Entities';
import useSubscribe from './useSubscribe';

vi.mock('home-assistant-js-websocket', () => ({
	createConnection: vi.fn(),
	createLongLivedTokenAuth: vi.fn(),
	ERR_INVALID_AUTH: 2,
}));

const mockConnection = () => {
	const listeners = {};
	let publish;
	return {
		addEventListener: (name, callback) => {
			listeners[name] = callback;
		},
		close: vi.fn(),
		ping: vi.fn().mockResolvedValue(undefined),
		subscribeMessage: vi.fn((callback) => {
			publish = callback;
		}),
		disconnect: () => listeners.disconnected(),
		send: (updates) => publish(updates),
	};
};

const mount = () => {
	const context = { setEntities: vi.fn(), setConnection: vi.fn() };
	const hook = renderHook(useSubscribe, {
		wrapper: ({ children }) => (
			<EntitiesContext.Provider value={context}>
				{children}
			</EntitiesContext.Provider>
		),
	});
	return { ...hook, ...context };
};

const advance = (ms = 0) =>
	act(async () => {
		await vi.advanceTimersByTimeAsync(ms);
	});
const temp = 'sensor.outdoor_temp';
const initial = { a: { [temp]: { s: '70', lc: 100 } } };

describe('useSubscribe', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.stubEnv('VITE_HASS_URL', 'https://example.home-assistant.local');
		vi.stubEnv('VITE_HASS_TOKEN', 'test-token');
		vi.stubEnv('VITE_ENABLE_HOT_TUB', 'false');
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllEnvs();
		vi.resetAllMocks();
	});

	it('throws at render time when Home Assistant config is missing', () => {
		vi.stubEnv('VITE_HASS_TOKEN', '');
		expect(mount).toThrow('Missing Home Assistant configuration');
	});

	it('filters the subscription and ignores unrelated and attribute-only changes', async () => {
		const socket = mockConnection();
		createConnection.mockResolvedValue(socket);
		const { setEntities, unmount } = mount();
		await advance();
		const message = socket.subscribeMessage.mock.calls[0][1];
		expect(message.type).toBe('subscribe_entities');
		expect(message.entity_ids).toContain(temp);
		expect(message.entity_ids).not.toContain('sensor.hot_tub_temp');
		act(() => {
			socket.send(initial);
			socket.send({ a: { 'sensor.other': { s: '8' } } });
			socket.send({
				c: { [temp]: { '+': { lu: 101, a: { label: 'test' } } } },
			});
		});
		expect(setEntities).toHaveBeenCalledTimes(1);
		act(() => socket.send({ c: { [temp]: { '+': { s: '71', lc: 105 } } } }));
		expect(setEntities).toHaveBeenLastCalledWith({
			[temp]: { state: '71', last_updated: new Date(105000).toISOString() },
		});
		act(() => socket.send({ r: [temp] }));
		expect(setEntities).toHaveBeenLastCalledWith({});
		unmount();
		expect(socket.close).toHaveBeenCalledOnce();
	});

	it('retries startup, waits for a fresh snapshot and preserves the last update through outages', async () => {
		vi.stubEnv('VITE_ENABLE_HOT_TUB', 'true');
		const first = mockConnection();
		const second = mockConnection();
		createConnection
			.mockRejectedValueOnce(1)
			.mockResolvedValueOnce(first)
			.mockResolvedValueOnce(second);
		const { result, setConnection, setEntities } = mount();
		await advance();
		expect(result.current.phase).toBe('offline');
		await advance(1000);
		expect(first.subscribeMessage.mock.calls[0][1].entity_ids).toContain(
			'sensor.hot_tub_temp',
		);
		expect(result.current.phase).toBe('offline');
		const lastUpdate = Date.now();
		act(() => first.send(initial));
		expect(result.current.phase).toBe('live');
		await advance(5000);
		act(() => first.disconnect());
		expect(result.current).toEqual({ phase: 'offline', lastUpdate });
		expect(setConnection).toHaveBeenLastCalledWith(null);
		await advance(1000);
		expect(result.current.phase).toBe('offline');
		act(() => second.send({ a: {} }));
		expect(result.current.phase).toBe('live');
		expect(setConnection).toHaveBeenLastCalledWith(second);
		expect(setEntities).toHaveBeenLastCalledWith({});
	});

	it('checks quiet connections and recovers if the socket stops responding', async () => {
		const socket = mockConnection();
		createConnection.mockResolvedValue(socket);
		const { result } = mount();
		await advance();
		act(() => socket.send(initial));
		await advance(60000);
		expect(socket.ping).toHaveBeenCalledOnce();
		expect(result.current.phase).toBe('live');
		socket.ping.mockReturnValueOnce(new Promise(() => {}));
		await advance(75000);
		expect(socket.close).toHaveBeenCalledOnce();
		expect(result.current.phase).toBe('offline');
	});

	it('stops retries when credentials are rejected', async () => {
		createConnection.mockRejectedValue(ERR_INVALID_AUTH);
		const { result } = mount();
		await advance(60000);
		expect(result.current.phase).toBe('auth');
		expect(createConnection).toHaveBeenCalledOnce();
	});

	it('closes late connections after unmount and cancels pending retries', async () => {
		const socket = mockConnection();
		createConnection.mockImplementation(
			() =>
				new Promise((resolve) => {
					setTimeout(() => resolve(socket), 21000);
				}),
		);
		const { unmount } = mount();
		await advance(20000);
		unmount();
		await advance(30000);
		expect(socket.close).toHaveBeenCalledOnce();
		expect(socket.subscribeMessage).not.toHaveBeenCalled();
		expect(createConnection).toHaveBeenCalledOnce();
	});
});
