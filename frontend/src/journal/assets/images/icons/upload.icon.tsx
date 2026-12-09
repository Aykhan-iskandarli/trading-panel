import {IIcon} from './icon.d';

function UploadIcon({size = 18, className}: IIcon) {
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
            <path d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'/>
            <path d='M17 8l-5-5-5 5M12 3v13'/>
        </svg>
    );
}

export default UploadIcon;
