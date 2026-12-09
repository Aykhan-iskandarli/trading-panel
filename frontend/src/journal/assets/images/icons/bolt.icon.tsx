import {IIcon} from './icon.d';

function BoltIcon({size = 18, className}: IIcon) {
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
            <path d='M13 2 4 14h7l-1 8 9-12h-7z'/>
        </svg>
    );
}

export default BoltIcon;
