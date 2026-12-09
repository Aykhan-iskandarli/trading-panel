import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

// Flat icon column on the right edge (a bar at the bottom on a phone).
export const useDockStyles = createUseStyles({
    dock: {
        width: rem(46),
        flexShrink: 0,
        margin: 0,
        padding: [rem(4), 0],
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: rem(2),
        background: colors.surface,
        borderRadius: [0, rem(4), rem(4), 0],   // its left side meets the watchlist, as on TradingView
        zIndex: 10,
        [breakpoint(sizes.mobile)]: {
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            width: 'auto',
            margin: 0,
            padding: [rem(4), rem(8), 'calc(4px + env(safe-area-inset-bottom))'],
            flexDirection: 'row',
            justifyContent: 'space-around',
            borderTop: `1px solid ${colors.border}`,
            borderRadius: 0,
        },
    },
    item: {
        position: 'relative',
        width: rem(38),
        height: rem(38),
        display: 'grid',
        placeItems: 'center',
        border: 0,
        borderRadius: rem(4),
        background: 'transparent',
        color: colors.paneIcon,
        cursor: 'pointer',
        transition: transition('background, color', 0.1),
        '&:hover': {
            background: colors.surfaceHover,
            color: colors.paneIcon,
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.accent}`,
            outlineOffset: -2,
        },
    },
    // TradingView's right bar: the open panel's button gets a grey square (#303030), not a colour.
    itemActive: {
        background: colors.paneActive,
        '&:hover': {
            background: colors.paneActive,
        },
    },
    divider: {
        width: rem(28),
        height: 1,
        margin: [rem(4), 0],
        background: colors.paneLine,
        flexShrink: 0,
    },
    itemSoon: {
        cursor: 'not-allowed',
        color: colors.textDim,
        '&:hover': {
            background: 'transparent',
            color: colors.textDim,
        },
    },
    soonDot: {
        position: 'absolute',
        top: rem(7),
        right: rem(7),
        width: rem(5),
        height: rem(5),
        borderRadius: '50%',
        background: colors.warning,
        opacity: 0.7,
    },
    spacer: {
        flex: 1,
        [breakpoint(sizes.mobile)]: {
            display: 'none',
        },
    },
    profile: {
        display: 'grid',
        placeItems: 'center',
        height: rem(38),
    },
}, {name: 'Dock'});
