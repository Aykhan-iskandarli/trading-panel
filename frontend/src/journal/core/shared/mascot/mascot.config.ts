import {IMascotFace, IMascotGender, IMascotLook, IMascotMood} from './mascot';

// Ağız formaları. Hamısı eyni quruluşdadır (M + 2×C + Z) ki, framer-motion
// bir formadan digərinə hamar morph edə bilsin. Struktur dəyişsə animasiya qırılar.
const mouths = {
    smile: 'M88 139 C94 143 106 143 112 139 C106 146 94 146 88 139 Z',
    openSmile: 'M85 137 C94 141 106 141 115 137 C111 152 89 152 85 137 Z',
    bigSmile: 'M82 135 C94 140 106 140 118 135 C114 157 86 157 82 135 Z',
    flat: 'M89 142 C95 142 105 142 111 142 C105 144 95 144 89 142 Z',
    frown: 'M88 146 C94 139 106 139 112 146 C106 142 94 142 88 146 Z',
    wobbly: 'M88 144 C94 139 106 147 112 141 C106 149 94 145 88 144 Z',
    yawn: 'M95 141 C97 137 103 137 105 141 C103 147 97 147 95 141 Z',
    focus: 'M91 142 C96 141 104 141 109 140 C104 143 96 144 91 142 Z',
    smirk: 'M89 142 C96 143 104 141 112 137 C106 145 96 145 89 142 Z',
};

export const mascotFaces: Record<IMascotMood, IMascotFace> = {
    idle: {upperLid: 0.1, lowerLid: 0.05, browY: 0, browTilt: 0, mouth: mouths.smile, teeth: false, blush: 0.12, headY: 0, headTilt: 0},
    greet: {upperLid: 0, lowerLid: 0.18, browY: -4, browTilt: 0, mouth: mouths.openSmile, teeth: true, blush: 0.3, headY: -2, headTilt: -3},
    happy: {upperLid: 0.05, lowerLid: 0.42, browY: -3, browTilt: 0, mouth: mouths.bigSmile, teeth: true, blush: 0.4, headY: -2, headTilt: 2},
    excited: {upperLid: 0, lowerLid: 0.25, browY: -6, browTilt: 0, mouth: mouths.bigSmile, teeth: true, blush: 0.45, headY: -3, headTilt: -2},
    neutral: {upperLid: 0.28, lowerLid: 0.05, browY: -1, browTilt: 4, mouth: mouths.flat, teeth: false, blush: 0.08, headY: 0, headTilt: 5},
    sad: {upperLid: 0.38, lowerLid: 0, browY: 1, browTilt: 14, mouth: mouths.frown, teeth: false, blush: 0.05, headY: 5, headTilt: -5},
    worried: {upperLid: 0.08, lowerLid: 0, browY: -3, browTilt: 18, mouth: mouths.wobbly, teeth: false, blush: 0.05, headY: 1, headTilt: 0},
    sleepy: {upperLid: 0.78, lowerLid: 0.12, browY: 2, browTilt: 2, mouth: mouths.yawn, teeth: false, blush: 0.1, headY: 4, headTilt: 9},
    focus: {upperLid: 0.2, lowerLid: 0.08, browY: 1, browTilt: -5, mouth: mouths.focus, teeth: false, blush: 0.08, headY: 0, headTilt: 0},
    // Bir qaş yuxarı — "əminsən?" baxışı
    skeptical: {upperLid: 0.18, lowerLid: 0.1, browY: 1, browTilt: -2, browSkew: -8, mouth: mouths.smirk, teeth: false, blush: 0.05, headY: 0, headTilt: 6},
    // Gözlər yumulu, yüngül təbəssüm — nəfəs məşqi
    calm: {upperLid: 0.86, lowerLid: 0.12, browY: -1, browTilt: 3, mouth: mouths.smile, teeth: false, blush: 0.18, headY: 0, headTilt: 0},
};

export const mascotLooks: Record<IMascotGender, IMascotLook> = {
    male: {
        skinLight: '#f7d3b3',
        skin: '#e8b28b',
        skinShadow: '#c98760',
        hair: '#26170f',
        hairHighlight: '#4a2e1e',
        iris: '#5a3a22',
        face: 'M100 42 C136 42 156 66 157 100 C158 128 150 150 132 162 C122 169 112 172 100 172 C88 172 78 169 68 162 C50 150 42 128 43 100 C44 66 64 42 100 42 Z',
        eyeRx: 12,
        eyeRy: 9.5,
        browWidth: 4.6,
    },
    female: {
        skinLight: '#f9dcc4',
        skin: '#efbf9c',
        skinShadow: '#d0936c',
        hair: '#3a1f14',
        hairHighlight: '#7a4426',
        iris: '#2f6aa8',
        face: 'M100 44 C134 44 154 66 155 98 C156 126 146 148 128 161 C118 168 109 171 100 171 C91 171 82 168 72 161 C54 148 44 126 45 98 C46 66 66 44 100 44 Z',
        eyeRx: 12.5,
        eyeRy: 10,
        browWidth: 3.2,
    },
};

// Qaşlar transform ilə yox, hazır koordinatlarla çəkilir: SVG-də framer-motion
// transform-ları ilk render-də bəzən tətbiq olunmur, path `d` morph-u isə həmişə dəqiqdir.
const brows = {
    left: {points: [[68, 94], [74, 88], [84, 87], [92, 90]], cx: 80, cy: 91, sign: -1},
    right: {points: [[108, 90], [116, 87], [126, 88], [132, 94]], cx: 120, cy: 91, sign: 1},
};

export const browPath = (side: 'left' | 'right', browY: number, browTilt: number): string => {
    const {points, cx, cy, sign} = brows[side];
    const angle = (sign * browTilt * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const [p0, p1, p2, p3] = points.map(([x, y]) => [
        (cx + (x - cx) * cos - (y - cy) * sin).toFixed(2),
        (cy + (x - cx) * sin + (y - cy) * cos + browY).toFixed(2),
    ]);
    return `M ${p0[0]} ${p0[1]} C ${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]} ${p3[0]} ${p3[1]}`;
};

// Bu mood-larda xarakter əl yelləyir.
export const wavingMoods: IMascotMood[] = ['greet', 'excited'];

// Bu mood-lara keçəndə konfetti partlayır.
export const celebrateMoods: IMascotMood[] = ['happy', 'excited'];

export const confettiColors = ['#0d80f2', '#22c3ff', '#22c55e', '#f59e0b', '#ec4899', '#a78bfa'];
