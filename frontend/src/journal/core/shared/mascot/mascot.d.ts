import {MotionValue} from 'framer-motion';

export type IMascotGender = 'male' | 'female';

export type IMascotMood =
    | 'idle'
    | 'greet'
    | 'happy'
    | 'excited'
    | 'neutral'
    | 'sad'
    | 'worried'
    | 'sleepy'
    | 'focus'
    | 'skeptical'
    | 'calm';

// Xarakterin ətrafındakı "hava": alov (qələbə seriyası), yağış buludu (stop seriyası), günəş (bulud dağılanda).
export type IMascotWeather = 'fire' | 'rain' | 'sun';

export type IMascotAccessory = 'coffee' | 'headphones' | 'trophy';

export interface IMascot {
    gender: IMascotGender;
    mood?: IMascotMood;
    weather?: IMascotWeather | null;
    accessory?: IMascotAccessory | null;
    size?: number;
    trackPointer?: boolean;
    className?: string;
    label?: string;
}

export interface IMascotBubble {
    text: string | null;
    placement?: 'top' | 'left' | 'right';
}

// Üz ifadəsi — hər mood üçün bir dəst. Dəyərlər arasında framer-motion keçid edir.
export interface IMascotFace {
    upperLid: number;     // 0 = açıq, 1 = tam bağlı
    lowerLid: number;     // 0 = aşağıda, 0.5 = gülən göz
    browY: number;        // mənfi = yuxarı
    browTilt: number;     // müsbət = qaşların içi yuxarı (kədər), mənfi = içi aşağı (fokus)
    browSkew?: number;    // yalnız sağ qaşa əlavə sürüşmə (mənfi = yuxarı)
    mouth: string;
    teeth: boolean;
    blush: number;
    headY: number;
    headTilt: number;
}

export interface IMascotLook {
    skinLight: string;
    skin: string;
    skinShadow: string;
    hair: string;
    hairHighlight: string;
    iris: string;
    face: string;
    eyeRx: number;
    eyeRy: number;
    browWidth: number;
}

export interface IGaze {
    x: MotionValue<number>;
    y: MotionValue<number>;
}
