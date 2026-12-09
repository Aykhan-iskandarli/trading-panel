import {IIcon} from './icon.d';

function ImageIcon({size = 18, className}: IIcon) {
    return (
        <svg
            width={size}
            height={size}
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth={2}
            strokeLinecap='round'
            strokeLinejoin='round'
            className={className}
            aria-hidden='true'
        >
            <rect x='3' y='3' width='18' height='18' rx='2'/>
            <circle cx='9' cy='9' r='2'/>
            <path d='m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21'/>
        </svg>
    );
}

export default ImageIcon;
