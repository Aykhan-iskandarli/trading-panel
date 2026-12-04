import fonts from '../abstracts/fonts';
import sizes from '../abstracts/sizes';

const typography = {
    '@global': {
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
        code: {
            fontFamily: fonts.mono,
            fontSize: '0.92em',
        },
    },
};

export default typography;
