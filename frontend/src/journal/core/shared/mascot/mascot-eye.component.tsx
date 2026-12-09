import {useId} from 'react';
import {motion, Transition, useTransform} from 'framer-motion';
import {IMascotEye} from './mascot-eye';

function MascotEyeComponent({cx, cy, side, look, upperLid, lowerLid, blinking, gaze, lashes}: IMascotEye) {

    const clipId = `eye-${useId().replace(/:/g, '')}`;
    const {eyeRx: rx, eyeRy: ry} = look;

    const irisX = useTransform(gaze.x, (v) => v * rx * 0.45);
    const irisY = useTransform(gaze.y, (v) => v * ry * 0.4);

    // Qapağın kənarı gözün iki küncündən keçən əyridir. Açıq gözdə əyri gözün yuxarı
    // qövsü ilə üst-üstə düşür (yuxarı qabarıq), bağlandıqca aşağı enib tərsinə qabarır.
    // Qapaqlar transform ilə yox, hazır koordinatlı path kimi çəkilir — `d` morph ilk render-dən dəqiqdir.
    const upperControl = cy - ry * 2 + upperLid * ry * 4.2;
    const lowerControl = cy + ry * 2 - lowerLid * ry * 2.6;
    const left = cx - rx - 3;
    const right = cx + rx + 3;

    const upperLidPath = `M ${left} ${cy - ry - 30} L ${right} ${cy - ry - 30} L ${right} ${cy} Q ${cx} ${upperControl} ${left} ${cy} Z`;
    const lowerLidPath = `M ${left} ${cy + ry + 30} L ${right} ${cy + ry + 30} L ${right} ${cy} Q ${cx} ${lowerControl} ${left} ${cy} Z`;

    const outer = side === 'left' ? cx - rx - 0.5 : cx + rx + 0.5;
    const flick = side === 'left' ? -4 : 4;
    // Kirpik xətti həmişə eyni quruluşdadır (qadın üçün əlavə iki "flick"), ki morph qırılmasın.
    const lashLine = `M ${cx - rx - 0.5} ${cy} Q ${cx} ${upperControl - 1} ${cx + rx + 0.5} ${cy}`
        + (lashes
            ? ` M ${outer} ${cy - 1} L ${outer + flick} ${cy - 5} M ${outer - flick * 0.5} ${cy - ry * 0.55} L ${outer + flick * 0.4} ${cy - ry * 0.55 - 4}`
            : '');

    const lidTransition: Transition = blinking
        ? {duration: 0.07, ease: 'easeIn'}
        : {duration: 0.28, ease: 'easeOut'};

    return (
        <g>
            <defs>
                <clipPath id={clipId}>
                    <ellipse cx={cx} cy={cy} rx={rx} ry={ry}/>
                </clipPath>
            </defs>

            <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill='#f8fafc'/>

            <g clipPath={`url(#${clipId})`}>
                <motion.g style={{x: irisX, y: irisY}}>
                    <circle cx={cx} cy={cy} r={ry * 0.64} fill={look.iris}/>
                    <circle cx={cx} cy={cy} r={ry * 0.64} fill='none' stroke='rgba(0, 0, 0, 0.35)' strokeWidth={1}/>
                    <circle cx={cx} cy={cy} r={ry * 0.31} fill='#0b0b0f'/>
                    <circle cx={cx + 1.9} cy={cy - 2} r={1.6} fill='#ffffff'/>
                    <circle cx={cx - 1.6} cy={cy + 1.8} r={0.8} fill='rgba(255, 255, 255, 0.7)'/>
                </motion.g>

                {/* Gözün yuxarısındakı yumşaq kölgə — dərinlik verir */}
                <ellipse cx={cx} cy={cy - ry} rx={rx} ry={ry * 0.45} fill='rgba(110, 70, 50, 0.08)'/>

                <motion.path
                    fill={look.skin}
                    initial={false}
                    d={lowerLidPath}
                    animate={{d: lowerLidPath}}
                    transition={{duration: 0.3, ease: 'easeOut'}}
                />
                <motion.path
                    fill={look.skin}
                    initial={false}
                    d={upperLidPath}
                    animate={{d: upperLidPath}}
                    transition={lidTransition}
                />
            </g>

            <motion.path
                fill='none'
                stroke='#1c1310'
                strokeWidth={lashes ? 2.2 : 1.8}
                strokeLinecap='round'
                initial={false}
                d={lashLine}
                animate={{d: lashLine}}
                transition={lidTransition}
            />
        </g>
    );
}

export default MascotEyeComponent;
