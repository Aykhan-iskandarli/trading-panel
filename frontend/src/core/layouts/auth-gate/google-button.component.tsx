import {useEffect, useRef, useState} from 'react';
import {useLoginScreenStyles} from './login-screen.style';
import {IGoogleButton} from './auth-gate';

const GSI_SRC = 'https://accounts.google.com/gsi/client';

interface IGsi {
    accounts: {
        id: {
            initialize: (o: {client_id: string; callback: (r: {credential?: string}) => void; ux_mode?: string}) => void;
            renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
        };
    };
}

let loading: Promise<IGsi> | null = null;
const loadGsi = (): Promise<IGsi> => {
    const w = window as unknown as {google?: IGsi};
    if (w.google?.accounts) return Promise.resolve(w.google);
    if (!loading) {
        loading = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = GSI_SRC;
            s.async = true;
            s.onload = () => (w.google ? resolve(w.google) : reject(new Error('gsi')));
            s.onerror = () => {
                loading = null;
                reject(new Error('gsi'));
            };
            document.head.appendChild(s);
        });
    }
    return loading;
};

// Google's own "Continue with Google" button (Google Identity Services): it returns an ID token
// that the server verifies. Drawn by Google in its dark pill style to sit with our buttons.
function GoogleButtonComponent({clientId, onCredential, onError, locale}: IGoogleButton) {
    const classes = useLoginScreenStyles();
    const box = useRef<HTMLDivElement>(null);
    const [failed, setFailed] = useState(false);
    // The latest handlers, read when Google answers: a new handler must not draw the button again.
    const handlers = useRef({onCredential, onError});
    handlers.current = {onCredential, onError};

    useEffect(() => {
        let alive = true;
        loadGsi().then((gsi) => {
            if (!alive || !box.current) return;
            gsi.accounts.id.initialize({
                client_id: clientId,
                callback: (r) => (r.credential ? handlers.current.onCredential(r.credential) : handlers.current.onError()),
            });
            box.current.replaceChildren();
            gsi.accounts.id.renderButton(box.current, {
                theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with',
                logo_alignment: 'center', width: Math.min(box.current.clientWidth || 360, 400), locale,
            });
        }).catch(() => alive && setFailed(true));
        return () => {
            alive = false;
        };
    }, [clientId, locale]);

    if (failed) return null;
    return <div className={classes.google} ref={box}/>;
}

export default GoogleButtonComponent;
