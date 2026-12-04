import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

export const useIndicatorBarStyles = createUseStyles({
    bar: {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: rem(8),
        padding: [rem(6), rem(12)],
        background: colors.glass,
        backdropFilter: 'blur(18px)',
        border: `1px solid ${colors.border}`,
        borderRadius: rem(sizes.radius),
    },
    title: {
        fontSize: sizes.tiny - 1,
        fontWeight: sizes.weight600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: colors.textDim,
        marginRight: rem(2),
        [breakpoint(sizes.mobile)]: {
            display: 'none',
        },
    },
    chip: {
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(7),
        minHeight: rem(30),
        padding: [0, rem(11)],
        borderRadius: rem(20),
        border: `1px solid ${colors.border}`,
        background: colors.surface,
        color: colors.textMuted,
        fontFamily: fonts.font,
        fontSize: sizes.small + 1,
        fontWeight: sizes.weight500,
        cursor: 'pointer',
        transition: transition('all', 0.18),
        '&:hover': {
            color: colors.text,
            borderColor: colors.borderStrong,
        },
    },
    chipOn: {
        color: colors.text,
        borderColor: colors.borderStrong,
        background: colors.surfaceHover,
    },
    dot: {
        width: rem(8),
        height: rem(8),
        borderRadius: '50%',
        background: colors.textDim,
        transition: transition('all', 0.2),
    },
    sdDot: {
        background: `linear-gradient(135deg, ${colors.sdBear} 50%, ${colors.sdBull} 50%)`,
        boxShadow: `0 0 10px ${colors.bearSoft}`,
    },
    smtDot: {
        borderRadius: rem(2),
        background: `linear-gradient(135deg, ${colors.smtBullLine} 50%, ${colors.smtBearLine} 50%)`,
        boxShadow: `0 0 10px ${colors.cyanSoft}`,
    },
    ssmtDot: {
        borderRadius: rem(2),
        background: `linear-gradient(90deg, ${colors.smtBearLine} 25%, ${colors.ssmtBull} 25% 50%, ${colors.textDim} 50% 75%, #9C27B0 75%)`,
    },
    swingDot: {
        background: `linear-gradient(135deg, ${colors.smtSwingBear} 50%, ${colors.smtSwingBull} 50%)`,
        boxShadow: `0 0 10px ${colors.accentSoft}`,
    },
    partnerDot: {
        background: colors.cyan,
        boxShadow: `0 0 10px ${colors.cyanSoft}`,
    },
    divider: {
        width: 1,
        height: rem(20),
        background: colors.border,
        margin: [0, rem(2)],
    },
    hint: {
        fontSize: sizes.tiny,
        color: colors.warning,
    },
}, {name: 'IndicatorBar'});
