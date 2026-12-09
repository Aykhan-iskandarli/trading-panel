import {IIcon} from './icon.d';

function InfoIcon({size = 18, className}: IIcon) {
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
            <circle cx={12} cy={12} r={9}/>
            <line x1={12} y1={11} x2={12} y2={16}/>
            <line x1={12} y1={7.5} x2={12} y2={7.6}/>
        </svg>
    );
}

export default InfoIcon;
