import colors from '../abstracts/color';
import {rem} from '../abstracts/functions';
import {reducedMotion} from '../abstracts/mixins';

const common = {
    '@global': {
        '*, *::before, *::after': {
            boxSizing: 'border-box',
        },
        'html, body, #root': {
            height: '100%',
            margin: 0,
        },
        body: {
            background: colors.ink,
            color: colors.text,
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
            overflow: 'hidden',
        },
        '::selection': {
            background: colors.accentSoft,
        },
        ':focus-visible': {
            outline: `2px solid ${colors.cyan}`,
            outlineOffset: 2,
        },
        '::-webkit-scrollbar': {
            width: rem(8),
            height: rem(8),
        },
        '::-webkit-scrollbar-thumb': {
            background: colors.borderStrong,
            borderRadius: rem(8),
        },
        [reducedMotion]: {
            '*, *::before, *::after': {
                animationDuration: '0.01ms !important',
                transitionDuration: '0.01ms !important',
            },
        },
    },
};

export default common;
