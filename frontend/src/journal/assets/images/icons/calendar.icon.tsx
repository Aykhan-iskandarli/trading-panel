import {IIcon} from './icon.d';

function CalendarIcon({size = 18, className}: IIcon) {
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
            <rect x='3' y='5' width='18' height='16' rx='2'/>
            <path d='M16 3v4M8 3v4M3 11h18'/>
        </svg>
    );
}

export default CalendarIcon;
