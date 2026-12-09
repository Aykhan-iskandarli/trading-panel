import {IIcon} from './icon.d';

function RobotIcon({size = 18, className}: IIcon) {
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
            <rect x='4' y='8' width='16' height='12' rx='2'/>
            <path d='M12 8V5M9 3h6'/>
            <path d='M9 13h.01M15 13h.01M9 17h6'/>
        </svg>
    );
}

export default RobotIcon;
