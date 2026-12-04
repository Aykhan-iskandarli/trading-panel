import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';

export const useLoaderStyles = createUseStyles({
    '@keyframes loaderSpin': {
        to: {transform: 'rotate(360deg)'},
    },
    loader: {
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
    },
    ring: {
        width: rem(34),
        height: rem(34),
        borderRadius: '50%',
        border: `3px solid ${colors.border}`,
        borderTopColor: colors.accent,
        borderRightColor: colors.cyan,
        animation: '$loaderSpin 0.9s linear infinite',
    },
}, {name: 'Loader'});
