import { useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSliders } from '@fortawesome/free-solid-svg-icons';

const key = 'climate-dashboard.layout';

export const useLayout = () => {
	const [layout, setLayout] = useState(() => {
		try {
			return localStorage.getItem(key) === 'classic' ? 'classic' : 'updated';
		} catch {
			return 'updated';
		}
	});
	const choose = (value) => {
		setLayout(value);
		try {
			localStorage.setItem(key, value);
		} catch {
			// A kiosk may disable browser storage. Keep the session choice.
		}
	};
	return [layout, choose];
};

const Picker = styled.div`
	position: relative;
	display: grid;
	place-items: center;
	flex: none;
	width: 44px;
	height: 44px;
	margin: -6px -8px -6px 0;
	border-radius: 50%;
	color: var(--text-secondary);
	font-size: 1.1rem;
	[data-layout='updated'] & {
		margin: -10px 0;
	}
	&:focus-within,
	&:hover {
		background: #ffffff18;
		color: white;
	}
	&:focus-within {
		outline: 2px solid var(--accent-cyan);
	}
	select {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}
`;

const LayoutPicker = ({ layout, onChange }) => (
	<Picker>
		<FontAwesomeIcon className="layout-icon" icon={faSliders} />
		<select
			aria-label="Dashboard layout"
			title="Dashboard layout"
			value={layout}
			onChange={(event) => onChange(event.target.value)}
		>
			<option value="updated">Updated layout</option>
			<option value="classic">Classic layout</option>
		</select>
	</Picker>
);
LayoutPicker.propTypes = {
	layout: PropTypes.string.isRequired,
	onChange: PropTypes.func.isRequired,
};
export default LayoutPicker;
