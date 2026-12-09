import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useOhlcLegendStyles = createUseStyles({
    legend: {
        position: 'absolute',
        top: rem(6),
        left: rem(8),
        right: rem(70),
        zIndex: 2,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: `${rem(1)} ${rem(8)}`,
        fontFamily: fonts.font,
        fontSize: rem(13),
        lineHeight: 1.5,
        fontVariantNumeric: 'tabular-nums',
        pointerEvents: 'none',
        color: `var(--lg-text, ${colors.text})`,
    },
    // Symbol · interval · source · status: hover on the status shows its hint.
    head: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(5),
        marginRight: rem(4),
        fontSize: rem(16),        // TradingView's legend title: 16px, the values 13px
        lineHeight: rem(20),
        pointerEvents: 'auto',
        whiteSpace: 'nowrap',
    },
    item: {
        display: 'inline-flex',
        gap: rem(3),
        whiteSpace: 'nowrap',
    },
    // Room for the widest value, so a shorter one does not pull the next item (or the next line) around.
    change: {
        minWidth: '15ch',
    },
    volume: {
        minWidth: '6ch',
    },
    key: {
        color: `var(--lg-text, ${colors.text})`,
    },
    up: {
        color: colors.bull,
    },
    down: {
        color: colors.bear,
    },
    extra: {
        flexBasis: '100%',
        pointerEvents: 'none',
    },
    note: {
        padding: [0, rem(6)],
        borderRadius: rem(4),
        background: colors.surfaceRaised,
        border: `1px solid ${colors.borderStrong}`,
        color: colors.text,
        fontSize: sizes.tiny,
    },
    forming: {
        color: colors.warning,
        fontSize: sizes.tiny,
    },
}, {name: 'OhlcLegend'});
