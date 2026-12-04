import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const usePanelStateStyles = createUseStyles({
    state: {
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: rem(10),
        padding: rem(24),
        textAlign: 'center',
        zIndex: 3,
        '& h3': {
            fontSize: sizes.base,
        },
        '& p': {
            maxWidth: rem(340),
            color: colors.textMuted,
            fontSize: sizes.small + 1,
        },
    },
    icon: {
        width: rem(56),
        height: rem(56),
        display: 'grid',
        placeItems: 'center',
        borderRadius: rem(18),
        border: `1px solid ${colors.borderStrong}`,
        background: colors.surfaceRaised,
        color: colors.textMuted,
    },
    iconError: {
        color: colors.bear,
        borderColor: colors.bearSoft,
        background: colors.bearSoft,
    },
    command: {
        padding: [rem(7), rem(12)],
        borderRadius: rem(10),
        border: `1px solid ${colors.border}`,
        background: colors.ink,
        color: colors.cyan,
        fontFamily: fonts.mono,
        fontSize: sizes.small,
        userSelect: 'all',
    },
}, {name: 'PanelState'});
