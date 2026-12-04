import {createUseStyles} from 'react-jss';
import colors, {gradients} from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useNotFoundStyles = createUseStyles({
    notFound: {
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: rem(12),
        textAlign: 'center',
        padding: rem(24),
        '& p': {
            color: colors.textMuted,
            maxWidth: rem(360),
        },
    },
    code: {
        fontFamily: fonts.mono,
        fontSize: rem(72),
        fontWeight: sizes.weight700,
        lineHeight: 1,
        background: gradients.accent,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
    },
}, {name: 'NotFound'});
