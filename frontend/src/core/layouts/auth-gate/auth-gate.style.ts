import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';

export const useAuthGateStyles = createUseStyles({
    loading: {
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: colors.ink,
    },
}, {name: 'AuthGate'});
