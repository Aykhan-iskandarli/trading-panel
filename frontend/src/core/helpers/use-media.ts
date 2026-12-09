import {useEffect, useState} from 'react';
import sizes from 'assets/styles/abstracts/sizes';

// True while the media query matches (re-renders on rotate / resize).
export const useMedia = (query: string) => {
    const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

    useEffect(() => {
        const list = window.matchMedia(query);
        const onChange = () => setMatches(list.matches);
        onChange();
        list.addEventListener('change', onChange);
        return () => list.removeEventListener('change', onChange);
    }, [query]);

    return matches;
};

// Phones: one chart, the compact bar, no drawing toolbar / paper panel. A phone turned sideways is wider
// than the breakpoint but still a touch screen with little height, so it counts too.
const PHONE = `(max-width: ${sizes.mobile}px), (pointer: coarse) and (max-height: 500px)`;

export const useIsMobile = () => useMedia(PHONE);
