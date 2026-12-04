import {createUseStyles} from 'react-jss';
import common from './base/common';
import typography from './base/typography';

type IGlobalRules = Record<string, Record<string, unknown>>;

// Merge rule by rule: a plain spread would let common's `body` replace typography's `body`.
const mergeGlobals = (...parts: IGlobalRules[]): IGlobalRules => {
    const out: IGlobalRules = {};
    for (const part of parts) {
        for (const [selector, rules] of Object.entries(part)) {
            out[selector] = {...(out[selector] ?? {}), ...rules};
        }
    }
    return out;
};

const useGlobalStyles = createUseStyles(
    {
        '@global': mergeGlobals(typography['@global'], common['@global']),
    },
    {name: 'Global'},
);

export default useGlobalStyles;
