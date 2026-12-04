import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useOhlcLegendStyles = createUseStyles({
    legend: {
        position: 'absolute',
        top: rem(8),
        left: rem(12),
        right: rem(70),
        zIndex: 2,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: `${rem(2)} ${rem(12)}`,
        fontFamily: fonts.mono,
        fontSize: sizes.small,
        fontVariantNumeric: 'tabular-nums',
        pointerEvents: 'none',
        color: colors.textMuted,
    },
    time: {
        color: colors.text,
        fontWeight: sizes.weight500,
    },
    item: {
        display: 'inline-flex',
        gap: rem(4),
    },
    key: {
        color: colors.textDim,
    },
    up: {
        color: colors.bull,
    },
    down: {
        color: colors.bear,
    },
    note: {
        padding: [0, rem(6)],
        borderRadius: rem(6),
        background: colors.surfaceRaised,
        border: `1px solid ${colors.borderStrong}`,
        color: colors.text,
        fontSize: sizes.tiny,
    },
    forming: {
        padding: [0, rem(6)],
        borderRadius: rem(6),
        border: `1px dashed ${colors.warning}`,
        color: colors.warning,
        fontSize: sizes.tiny,
    },
}, {name: 'OhlcLegend'});
