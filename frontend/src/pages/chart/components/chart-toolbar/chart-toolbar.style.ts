import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

export const useChartToolbarStyles = createUseStyles({
    toolbar: {
        display: 'flex',
        alignItems: 'flex-end',
        gap: rem(14),
        padding: [rem(10), rem(14)],
        background: colors.glass,
        backdropFilter: 'blur(18px)',
        border: `1px solid ${colors.border}`,
        borderRadius: rem(sizes.radius + 2),
        boxShadow: `0 10px 40px ${colors.shadow}`,
        overflowX: 'auto',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': {
            display: 'none',
        },
        [breakpoint(sizes.mobile)]: {
            flexWrap: 'wrap',
            gap: rem(8),
            padding: rem(8),
            overflowX: 'visible',
        },
    },
    group: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(5),
        flexShrink: 0,
    },
    label: {
        paddingLeft: rem(4),
        fontSize: sizes.tiny - 1,
        fontWeight: sizes.weight600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: colors.textDim,
        [breakpoint(sizes.mobile)]: {
            display: 'none',
        },
    },
    spacer: {
        flex: 1,
        minWidth: rem(8),
    },
    sync: {
        width: rem(sizes.touchTarget),
        height: rem(sizes.touchTarget),
        display: 'grid',
        placeItems: 'center',
        borderRadius: rem(12),
        border: `1px solid ${colors.border}`,
        background: colors.surface,
        color: colors.textMuted,
        cursor: 'pointer',
        flexShrink: 0,
        transition: transition('all', 0.18),
        '&:hover': {
            color: colors.text,
            borderColor: colors.borderStrong,
        },
    },
    syncOn: {
        color: colors.cyan,
        borderColor: colors.cyan,
        background: colors.cyanSoft,
        boxShadow: `0 0 18px ${colors.cyanSoft}`,
        '&:hover': {
            color: colors.cyan,
            borderColor: colors.cyan,
        },
    },
    ticker: {
        fontFamily: fonts.mono,
        fontSize: sizes.tiny,
        color: colors.textDim,
    },
}, {name: 'ChartToolbar'});
