import fonts from '../abstracts/fonts';
import sizes from '../abstracts/sizes';

const typography = {
    '@global': {
        // Every size is in rem: pinned to 16px so a browser's own font setting cannot shrink the panels.
        html: {
            fontSize: 16,
        },
        body: {
            fontFamily: fonts.font,
            fontSize: sizes.text,
            lineHeight: 1.5,
        },
        'h1, h2, h3, h4': {
            margin: 0,
            fontWeight: sizes.weight600,
            letterSpacing: '-0.01em',
        },
        p: {
            margin: 0,
        },
        // Browsers give form controls their own font (Arial): TradingView's stack everywhere.
        'button, input, select, textarea': {
            fontFamily: 'inherit',
        },
        code: {
            fontFamily: fonts.mono,
            fontSize: '0.92em',
        },
    },
};

export default typography;
