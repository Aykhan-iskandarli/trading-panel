import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useProfileMenuStyles = createUseStyles({
    button: {
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        width: rem(30),
        height: rem(30),
        padding: 0,
        border: 'none',
        borderRadius: '50%',
        background: 'transparent',
        cursor: 'pointer',
        '&:hover $initial, &:hover $avatar': {
            boxShadow: `0 0 0 2px ${colors.surfaceHover}`,
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.accent}`,
            outlineOffset: 1,
        },
    },
    avatar: {
        width: rem(26),
        height: rem(26),
        borderRadius: '50%',
        objectFit: 'cover',
    },
    initial: {
        width: rem(26),
        height: rem(26),
        display: 'grid',
        placeItems: 'center',
        borderRadius: '50%',
        background: colors.avatar,
        color: colors.white,
        fontSize: rem(11),
        fontWeight: sizes.weight600,
        letterSpacing: '0.02em',
        userSelect: 'none',
    },
    // The menu's first row: who is signed in.
    who: {
        display: 'flex',
        flexDirection: 'column',
        lineHeight: 1.35,
        padding: [rem(2), 0],
    },
    whoName: {
        color: colors.white,
        fontWeight: sizes.weight600,
        fontSize: rem(14),
    },
    whoEmail: {
        color: colors.textMuted,
        fontSize: rem(12),
    },
}, {name: 'ProfileMenu'});
