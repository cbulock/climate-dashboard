import styled from 'styled-components';

export const Panel = styled.section`
	position: relative;
	min-width: 0;
	min-height: 0;
	overflow: hidden;
	border: 1px solid var(--panel-border);
	border-radius: var(--radius-xl);
	background: linear-gradient(
		180deg,
		rgba(255, 255, 255, 0.06),
		rgba(255, 255, 255, 0.03)
	);
	box-shadow: var(--panel-shadow);
	backdrop-filter: blur(20px);
`;

export const PanelInner = styled.div`
	position: relative;
	z-index: 1;
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 1rem;
	height: 100%;
`;

export const PanelEyebrow = styled.p`
	margin: 0;
	font-size: 0.75rem;
	font-weight: 700;
	letter-spacing: 0.18em;
	text-transform: uppercase;
	color: var(--text-muted);
`;

export const PanelTitle = styled.h2`
	margin: 0;
	font-size: 0.95rem;
	font-weight: 700;
	color: var(--text-primary);
`;

export const HiddenText = styled.span`
	position: absolute;
	width: 1px;
	height: 1px;
	clip-path: inset(50%);
	overflow: hidden;
	white-space: nowrap;
`;

export const Warning = styled.span`
	font-size: 0.75rem;
	font-weight: 800;
	line-height: 1.2;
	color: var(--accent-red);
`;

export const AccentBadge = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	padding: 0.4rem 0.65rem;
	border-radius: 999px;
	font-size: 0.88rem;
	background: rgba(255, 255, 255, 0.06);
	border: 1px solid rgba(255, 255, 255, 0.08);
`;
