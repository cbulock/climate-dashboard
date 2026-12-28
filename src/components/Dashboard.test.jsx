import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Dashboard from '../Dashboard';
import renderWithEntities from '../test/renderWithEntities';

vi.mock('../hooks/useSubscribe', () => ({
	default: vi.fn(),
}));

const entities = {
	'sensor.outdoor_temp': { state: '58' },
	'sensor.indoor_temp': { state: '71' },
	'sensor.outdoor_humidity': { state: '45' },
	'sensor.indoor_humidity': { state: '38' },
	'sensor.hot_tub_temp': { state: '101' },
	'sensor.upstairs_temp': { state: '72' },
	'sensor.upstairs_humidity': { state: '36' },
	'sensor.main_floor_temp': { state: '70' },
	'sensor.main_floor_humidity': { state: '40' },
	'sensor.basement_temp': { state: '67' },
	'sensor.basement_humidity': { state: '50' },
	'sensor.wind_avg': { state: '12' },
	'sensor.wind_direction': { state: '180' },
	'sensor.pond_temp': { state: '64' },
	'sensor.uv_index': { state: '8' },
};

describe('Dashboard', () => {
	beforeEach(() => {
		localStorage.clear();
		import.meta.env.VITE_ENABLE_HOT_TUB = undefined;
	});

	afterEach(() => {
		delete import.meta.env.VITE_ENABLE_HOT_TUB;
		vi.restoreAllMocks();
		localStorage.clear();
	});

	it('renders the core climate dashboard without pool or hot tub panels by default', () => {
		renderWithEntities(<Dashboard />, { entities });

		expect(
			screen.getByRole('heading', { name: 'Outside' }),
		).toBeInTheDocument();
		expect(screen.getByRole('region', { name: 'Outside' })).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: 'Main floor' }),
		).toBeInTheDocument();
		expect(screen.getByText(/58/)).toBeInTheDocument();
		expect(
			within(screen.getByRole('region', { name: 'Main floor' })).getByText(
				/70/,
			),
		).toBeInTheDocument();
		expect(screen.queryByText(/71/)).not.toBeInTheDocument();
		expect(screen.queryByText(/101/)).not.toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: 'Home levels' }),
		).toBeInTheDocument();
		expect(
			within(screen.getByRole('region', { name: 'Home levels' }))
				.getAllByText(/^(Upstairs|Main|Basement)$/)
				.map(({ textContent }) => textContent),
		).toEqual(['Upstairs', 'Main', 'Basement']);
		expect(screen.getByRole('heading', { name: 'Wind' })).toBeInTheDocument();
		expect(screen.getByText('MPH')).toBeInTheDocument();
		expect(screen.getByText(/Wind direction: South, 180°/)).toBeInTheDocument();
		expect(
			screen.getByRole('region', { name: 'Pond and UV' }),
		).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Pond' })).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: 'UV index' }),
		).toBeInTheDocument();
		expect(screen.getByText(/64/)).toBeInTheDocument();
		expect(screen.getByText('8')).toBeInTheDocument();
		expect(screen.getByText('Very high')).toBeInTheDocument();
		const uvCard = screen.getByText('Very high').closest('[data-uv-risk]');

		expect(uvCard).toHaveAttribute('data-uv-risk', 'very-high');
	});

	it('switches to the classic display and persists either choice across reloads', () => {
		const mount = () => renderWithEntities(<Dashboard />, { entities });
		const select = () =>
			screen.getByRole('combobox', { name: 'Dashboard layout' });
		const initial = mount();
		expect(select()).toHaveValue('updated');
		fireEvent.change(select(), { target: { value: 'classic' } });
		expect(
			screen.getByRole('region', { name: 'Outdoor Climate' }),
		).toBeInTheDocument();
		expect(
			screen.getByRole('region', { name: 'Main Floor Climate' }),
		).toHaveTextContent('70°');
		expect(
			within(screen.getByRole('region', { name: 'Home levels' })).getAllByText(
				/^(2|1|B)$/,
			),
		).toHaveLength(3);
		expect(screen.getByText('Very high UV')).toBeInTheDocument();
		initial.unmount();
		const restored = mount();
		expect(select()).toHaveValue('classic');
		fireEvent.change(select(), { target: { value: 'updated' } });
		restored.unmount();
		mount();
		expect(select()).toHaveValue('updated');
		expect(screen.getByText('South')).toBeInTheDocument();
	});
	it('allows switching even when browser storage is blocked', () => {
		const blocked = () => {
			throw new Error('storage blocked');
		};
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
		renderWithEntities(<Dashboard />, { entities });
		fireEvent.change(screen.getByRole('combobox'), {
			target: { value: 'classic' },
		});
		expect(screen.getByText('Outdoor Climate')).toBeInTheDocument();
	});
	it.each([
		['0', 'Calm'],
		['0.3', '<1'],
		['unknown', '—'],
	])('distinguishes wind speed %s', (state, label) => {
		renderWithEntities(<Dashboard />, {
			entities: { ...entities, 'sensor.wind_avg': { state } },
		});
		expect(
			within(screen.getByRole('region', { name: 'Wind' })).getByText(label),
		).toBeInTheDocument();
	});
	it('shows the hot tub panel when the feature flag is enabled', () => {
		import.meta.env.VITE_ENABLE_HOT_TUB = 'true';

		renderWithEntities(<Dashboard />, { entities });

		expect(screen.getByText(/101/)).toBeInTheDocument();
	});

	it('hides missing units, warnings and direction instead of displaying invalid readings', () => {
		renderWithEntities(<Dashboard />, {
			entities: {
				'sensor.outdoor_temp': { state: 'unknown' },
				'sensor.wind_direction': { state: 'unavailable' },
				'sensor.pond_temp': { state: '' },
				'sensor.uv_index': { state: 'unavailable' },
				'sensor.main_floor_temp': { state: '0' },
			},
		});
		expect(screen.getAllByText('0°')).toHaveLength(2);
		expect(
			screen.queryByText(
				/unknown|unavailable°|unavailable%|High temperature|MPH/,
			),
		).not.toBeInTheDocument();
		expect(screen.getByText('Wind direction unavailable')).toBeInTheDocument();
		expect(
			screen.getByRole('region', { name: 'Pond and UV' }),
		).toHaveTextContent('Pond—UV index—');
		expect(
			screen.getByRole('region', { name: 'Wind' }).querySelector('svg'),
		).toBeNull();
	});

	it('marks temperature panels when raw values exceed heat thresholds', () => {
		renderWithEntities(<Dashboard />, {
			entities: {
				...entities,
				'sensor.outdoor_temp': { state: '100.1' },
				'sensor.main_floor_temp': { state: '80.1' },
				'sensor.pond_temp': { state: '90.1' },
			},
		});

		['100.1', '80.1', '90.1'].forEach((value) =>
			expect(screen.getByText(`High · ${value}°`)).toBeInTheDocument(),
		);
		expect(screen.getByRole('region', { name: 'Outside' })).toHaveAttribute(
			'data-heat-warning',
			'true',
		);
		expect(screen.getByRole('region', { name: 'Main floor' })).toHaveAttribute(
			'data-heat-warning',
			'true',
		);
		expect(
			screen
				.getByRole('heading', { name: 'Pond' })
				.closest('[data-heat-warning]'),
		).toHaveAttribute('data-heat-warning', 'true');
	});
});
