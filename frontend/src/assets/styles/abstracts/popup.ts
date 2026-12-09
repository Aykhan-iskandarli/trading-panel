import {rem} from './functions';

// TradingView's menus (interval list, tool lists, right-click menus): a frosted grey glass the chart
// shows through, 8px corners, rows that darken on hover and turn light (#F2F2F2, black text) when chosen.
export const POPUP_BG = 'rgba(46, 46, 46, 0.8)';
export const POPUP_BLUR = 'blur(24px) saturate(1.4)';
export const POPUP_HOVER = 'rgba(0, 0, 0, 0.28)';
export const POPUP_SELECTED = '#F2F2F2';
export const POPUP_LINE = 'rgba(255, 255, 255, 0.08)';

export const tvPopup = () => ({
    background: POPUP_BG,
    backdropFilter: POPUP_BLUR,
    WebkitBackdropFilter: POPUP_BLUR,
    borderRadius: rem(8),
    boxShadow: `inset 0 0 0 1px rgba(255, 255, 255, 0.06), 0 ${rem(8)} ${rem(28)} rgba(0, 0, 0, 0.5)`,
});
