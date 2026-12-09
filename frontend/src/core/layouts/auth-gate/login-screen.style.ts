import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

const PHONE = '@media (max-width: 899px)';
const FIELD_BG = '#1A1A1A';
const LIGHT = '#F2F2F2';

export const useLoginScreenStyles = createUseStyles({
    screen: {
        minHeight: '100dvh',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.15fr) minmax(420px, 1fr)',
        background: colors.ink,
        color: colors.text,
        [PHONE]: {
            gridTemplateColumns: '1fr',
        },
    },
    // ---- left: brand, copy, the drawn chart
    hero: {
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        padding: [rem(36), rem(48), 0],
        borderRight: '1px solid rgba(255, 255, 255, 0.06)',
        background: 'radial-gradient(120% 80% at 0% 0%, #0E1A14 0%, #000 55%)',
        overflow: 'hidden',
        [PHONE]: {
            display: 'none',
        },
    },
    brand: {
        alignSelf: 'flex-start',
        padding: 0,
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        '&:disabled': {cursor: 'default'},
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        fontSize: rem(17),
        fontWeight: sizes.weight600,
        color: colors.white,
        letterSpacing: '0.01em',
    },
    brandLogo: {
        width: rem(32),
        height: rem(32),
        borderRadius: rem(9),
    },
    mobileBrand: {
        display: 'none',
        padding: 0,
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        [PHONE]: {
            display: 'flex',
            alignItems: 'center',
            gap: rem(10),
            marginBottom: rem(24),
            fontSize: rem(17),
            fontWeight: sizes.weight600,
            color: colors.white,
        },
    },
    heroCopy: {
        marginTop: 'auto',
        maxWidth: rem(520),
    },
    heroTitle: {
        margin: 0,
        fontSize: 'clamp(34px, 3.6vw, 52px)',
        lineHeight: 1.08,
        fontWeight: sizes.weight600,
        letterSpacing: '-0.02em',
        color: colors.white,
    },
    heroText: {
        margin: [rem(16), 0, rem(24)],
        fontSize: rem(16),
        lineHeight: 1.55,
        color: colors.textMuted,
    },
    heroPoints: {
        listStyle: 'none',
        margin: 0,
        padding: 0,
        display: 'grid',
        gap: rem(10),
        fontSize: rem(14),
        color: colors.text,
        '& li': {
            display: 'flex',
            alignItems: 'center',
            gap: rem(10),
        },
        '& svg': {
            color: colors.bull,
            flexShrink: 0,
        },
    },
    heroChart: {
        display: 'block',
        width: 'calc(100% + 48px)',
        height: '38vh',
        minHeight: rem(220),
        marginTop: rem(32),
    },
    heroCandle: {
        transformBox: 'fill-box',
        transformOrigin: 'center bottom',
        animation: '$rise 520ms cubic-bezier(.22,1,.36,1) both',
        '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
        },
    },
    heroPrice: {
        animation: '$fade 600ms ease 1.6s both',
        '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
        },
    },
    '@keyframes rise': {
        from: {opacity: 0, transform: 'scaleY(0.2)'},
        to: {opacity: 1, transform: 'scaleY(1)'},
    },
    '@keyframes fade': {
        from: {opacity: 0},
        to: {opacity: 1},
    },
    // ---- right: the form
    side: {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: [rem(32), rem(24)],
        [PHONE]: {
            justifyContent: 'flex-start',
            alignItems: 'stretch',
            padding: [rem(28), rem(20), 'calc(24px + env(safe-area-inset-bottom))'],
        },
    },
    card: {
        width: '100%',
        maxWidth: rem(400),
        [PHONE]: {
            maxWidth: 'none',
        },
    },
    tabs: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        padding: rem(4),
        marginBottom: rem(28),
        borderRadius: rem(999),
        background: FIELD_BG,
    },
    tab: {
        height: rem(38),
        border: 'none',
        borderRadius: rem(999),
        background: 'transparent',
        color: colors.textMuted,
        fontSize: rem(14),
        fontWeight: sizes.weight500,
        cursor: 'pointer',
        transition: 'background .2s, color .2s',
        '&:hover': {
            color: colors.white,
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.white}`,
            outlineOffset: 2,
        },
    },
    tabOn: {
        background: LIGHT,
        color: `${colors.ink} !important`,
    },
    back: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(6),
        height: rem(36),
        marginBottom: rem(20),
        padding: [0, rem(12), 0, rem(8)],
        border: 'none',
        borderRadius: rem(999),
        background: FIELD_BG,
        color: colors.text,
        fontSize: rem(14),
        cursor: 'pointer',
        '&:hover': {
            color: colors.white,
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.white}`,
            outlineOffset: 2,
        },
    },
    form: {
        display: 'grid',
        gap: rem(16),
    },
    head: {
        marginBottom: rem(4),
    },
    title: {
        margin: 0,
        fontSize: rem(28),
        lineHeight: 1.15,
        fontWeight: sizes.weight600,
        letterSpacing: '-0.01em',
        color: colors.white,
    },
    text: {
        margin: [rem(8), 0, 0],
        fontSize: rem(15),
        lineHeight: 1.5,
        color: colors.textMuted,
        overflowWrap: 'anywhere',
    },
    field: {
        display: 'grid',
        gap: rem(6),
        '& .ant-input-affix-wrapper, & > .ant-input': {
            height: rem(46),
            borderRadius: rem(10),
            background: FIELD_BG,
            borderColor: 'transparent',
            fontSize: rem(15),
            boxShadow: 'none',
        },
        '& .ant-input-affix-wrapper .ant-input': {
            background: 'transparent',
            fontSize: rem(15),
        },
        '& .ant-input-affix-wrapper:hover, & > .ant-input:hover': {
            borderColor: colors.borderStrong,
        },
        '& .ant-input-affix-wrapper-focused, & > .ant-input:focus': {
            borderColor: `${colors.text} !important`,
            boxShadow: 'none',
        },
        '& .ant-input-status-error, & .ant-input-affix-wrapper-status-error': {
            borderColor: `${colors.bear} !important`,
        },
        '& .ant-input::placeholder': {
            color: colors.textDim,
        },
    },
    label: {
        fontSize: rem(13),
        fontWeight: sizes.weight500,
        color: colors.text,
    },
    labelRow: {
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: rem(8),
    },
    link: {
        justifySelf: 'start',
        padding: 0,
        border: 'none',
        background: 'none',
        color: colors.textMuted,
        fontSize: rem(13),
        cursor: 'pointer',
        textDecoration: 'underline',
        textUnderlineOffset: 3,
        textDecorationColor: 'rgba(255,255,255,0.25)',
        '&:hover:not(:disabled)': {
            color: colors.white,
        },
        '&:disabled': {
            cursor: 'default',
            textDecoration: 'none',
            color: colors.textDim,
        },
    },
    eye: {
        display: 'inline-flex',
        color: colors.textMuted,
        cursor: 'pointer',
    },
    hint: {
        fontSize: rem(12),
        color: colors.textDim,
    },
    fieldError: {
        fontSize: rem(12),
        color: colors.bear,
    },
    error: {
        padding: [rem(10), rem(14)],
        borderRadius: rem(10),
        background: colors.bearSoft,
        color: '#FF8A94',
        fontSize: rem(14),
        lineHeight: 1.45,
    },
    notice: {
        padding: [rem(10), rem(14)],
        borderRadius: rem(10),
        background: colors.bullSoft,
        color: '#4FD1B5',
        fontSize: rem(14),
    },
    invite: {
        display: 'flex',
        gap: rem(12),
        alignItems: 'flex-start',
        padding: rem(14),
        borderRadius: rem(12),
        background: 'linear-gradient(135deg, rgba(242, 196, 92, 0.14), rgba(242, 196, 92, 0.04))',
        border: '1px solid rgba(242, 196, 92, 0.28)',
        fontSize: rem(13),
        lineHeight: 1.45,
        color: colors.textMuted,
        '& b': {
            display: 'block',
            marginBottom: rem(2),
            fontSize: rem(14),
            color: colors.white,
        },
    },
    inviteBad: {
        background: FIELD_BG,
        borderColor: colors.border,
    },
    inviteBadge: {
        flexShrink: 0,
        padding: [rem(3), rem(8)],
        borderRadius: rem(6),
        background: '#F2C45C',
        color: colors.ink,
        fontSize: rem(11),
        fontWeight: sizes.weight700,
        letterSpacing: '0.06em',
    },
    code: {
        display: 'grid',
        gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
        gap: rem(8),
        marginBottom: rem(4),
    },
    codeBox: {
        width: '100%',
        height: rem(56),
        border: '1px solid transparent',
        borderRadius: rem(12),
        background: FIELD_BG,
        color: colors.white,
        fontSize: rem(24),
        fontWeight: sizes.weight600,
        fontFamily: 'inherit',
        textAlign: 'center',
        caretColor: colors.white,
        outline: 'none',
        transition: 'border-color .15s, background .15s',
        '&:focus': {
            borderColor: colors.text,
        },
        '&:disabled': {
            opacity: 0.6,
        },
    },
    codeBoxOn: {
        background: '#222',
    },
    codeBoxBad: {
        borderColor: `${colors.bear} !important`,
    },
    news: {
        color: `${colors.textMuted} !important`,
        fontSize: rem(13),
    },
    submit: {
        height: `${rem(48)} !important`,
        marginTop: rem(4),
        borderRadius: `${rem(999)} !important`,
        background: `${LIGHT} !important`,
        borderColor: `${LIGHT} !important`,
        color: `${colors.ink} !important`,
        fontSize: `${rem(15)} !important`,
        fontWeight: sizes.weight600,
        boxShadow: 'none !important',
        transition: 'transform .15s, background .2s',
        '&:hover': {
            background: '#FFFFFF !important',
        },
        '&:active': {
            transform: 'scale(0.985)',
        },
    },
    or: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(12),
        fontSize: rem(12),
        color: colors.textDim,
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        '&::before, &::after': {
            content: '""',
            flex: 1,
            height: 1,
            background: 'rgba(255, 255, 255, 0.08)',
        },
    },
    googleBlock: {
        display: 'grid',
        gap: rem(16),
        marginTop: rem(16),
    },
    // Kept in the page (not unmounted) on the code / reset steps, so the button is not drawn again.
    googleHidden: {
        display: 'none',
    },
    // The size Google's button takes, reserved before it is drawn: nothing below moves when it loads.
    google: {
        display: 'flex',
        justifyContent: 'center',
        height: rem(44),
        overflow: 'hidden',
    },
    terms: {
        margin: 0,
        fontSize: rem(12),
        color: colors.textDim,
        textAlign: 'center',
    },
    offline: {
        gridColumn: '1 / -1',
        placeSelf: 'center',
        display: 'grid',
        justifyItems: 'center',
        gap: rem(14),
        color: colors.textMuted,
        textAlign: 'center',
    },
    offlineLogo: {
        width: rem(56),
        height: rem(56),
        borderRadius: rem(14),
    },
}, {name: 'LoginScreen'});
