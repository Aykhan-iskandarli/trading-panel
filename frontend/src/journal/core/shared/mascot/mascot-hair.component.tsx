import {IMascotHair} from './mascot-hair';

// Saç iki qatdır: `back` başın arxasında (uzun saç), `front` alnın üstündə.
function MascotHairComponent({gender, layer, look}: IMascotHair) {

    if (gender === 'male') {
        if (layer === 'back') {
            return null;
        }

        return (
            <g>
                <path
                    d='M43 102 C38 70 52 40 84 32 C108 26 138 32 152 52 C160 64 160 84 157 102 C154 88 150 78 144 72 C134 76 120 74 110 66 C100 74 80 78 64 72 C56 78 50 88 43 102 Z'
                    fill={look.hair}
                />
                <path
                    d='M64 62 C70 38 96 26 122 31 C140 35 151 47 149 60 C139 50 121 45 105 51 C92 56 77 63 64 62 Z'
                    fill={look.hairHighlight}
                />
                <path d='M80 44 C92 36 110 34 124 38' fill='none' stroke='rgba(255, 255, 255, 0.12)' strokeWidth={2} strokeLinecap='round'/>
                <path d='M44 96 L44 112 C46 112 48 108 48 100 Z' fill={look.hair}/>
                <path d='M156 96 L156 112 C154 112 152 108 152 100 Z' fill={look.hair}/>
            </g>
        );
    }

    if (layer === 'back') {
        return (
            <path
                d='M40 106 C34 64 62 28 100 28 C140 28 168 62 160 108 C166 150 170 196 156 222 C140 230 60 230 44 222 C30 196 34 150 40 106 Z'
                fill={look.hair}
            />
        );
    }

    return (
        <g>
            <path
                d='M45 104 C40 66 62 36 100 34 C136 32 160 58 156 100 C150 84 140 70 124 62 C108 72 84 78 62 84 C54 90 48 96 45 104 Z'
                fill={look.hair}
            />
            <path
                d='M60 78 C72 56 96 44 124 50 C110 52 92 60 78 74 C72 78 66 80 60 78 Z'
                fill={look.hairHighlight}
            />
            <path d='M45 100 C38 126 40 156 50 178 C52 156 50 130 56 104 Z' fill={look.hair}/>
            <path d='M155 98 C162 126 160 156 150 178 C148 156 150 130 145 104 Z' fill={look.hair}/>
            <path d='M98 40 C116 38 134 44 146 58' fill='none' stroke='rgba(255, 255, 255, 0.14)' strokeWidth={2} strokeLinecap='round'/>
        </g>
    );
}

export default MascotHairComponent;
