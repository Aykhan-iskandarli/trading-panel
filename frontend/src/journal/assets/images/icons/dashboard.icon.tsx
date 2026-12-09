import {IIcon} from './icon.d';

function DashboardIcon({size = 18, className}: IIcon) {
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
            <rect x='3' y='3' width='7' height='7' rx='1'/>
            <rect x='14' y='3' width='7' height='7' rx='1'/>
            <rect x='3' y='14' width='7' height='7' rx='1'/>
            <rect x='14' y='14' width='7' height='7' rx='1'/>
        </svg>
    );
}

export default DashboardIcon;
