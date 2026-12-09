import {useEffect, useMemo, useState} from 'react';
import {motion} from 'framer-motion';
import {confettiColors} from './mascot.config';

// Bir dəfəlik konfetti partlayışı. Hər yeni partlayış üçün `key` dəyişdirilib yenidən mount olunur.
function MascotConfettiComponent() {

    const [visible, setVisible] = useState<boolean>(true);

    const pieces = useMemo(
        () => Array.from({length: 26}, (_, index) => ({
            id: index,
            x: (Math.random() - 0.5) * 320,
            y: -60 - Math.random() * 140,
            fall: 90 + Math.random() * 90,
            rotate: (Math.random() - 0.5) * 720,
            color: confettiColors[index % confettiColors.length],
            width: 5 + Math.random() * 5,
            round: Math.random() < 0.3,
            delay: Math.random() * 0.12,
        })),
        [],
    );

    useEffect(() => {
        const timeout = window.setTimeout(() => setVisible(false), 1900);
        return () => window.clearTimeout(timeout);
    }, []);

    if (!visible) {
        return null;
    }

    return (
        <div className='mascot__confetti' aria-hidden='true'>
            {pieces.map((piece) => (
                <motion.span
                    key={piece.id}
                    className='mascot__confetti-piece'
                    style={{
                        background: piece.color,
                        width: piece.width,
                        height: piece.round ? piece.width : piece.width * 1.8,
                        borderRadius: piece.round ? '50%' : 2,
                    }}
                    initial={{x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4}}
                    animate={{
                        x: piece.x,
                        y: [0, piece.y, piece.y + piece.fall],
                        opacity: [1, 1, 0],
                        rotate: piece.rotate,
                        scale: 1,
                    }}
                    transition={{duration: 1.7, delay: piece.delay, ease: [0.2, 0.7, 0.4, 1]}}
                />
            ))}
        </div>
    );
}

export default MascotConfettiComponent;
