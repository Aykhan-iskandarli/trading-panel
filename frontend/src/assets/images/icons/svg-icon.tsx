import {ReactNode} from 'react';
import {IIcon} from './icon';

// Shared 24x24 stroke-icon frame. Decorative by default: the button around it carries the label.
function SvgIconComponent({size = 20, className, children}: IIcon & {children: ReactNode}) {
    return (
        <svg
            className={className}
            width={size}
            height={size}
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth={1.8}
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
            focusable='false'
        >
            {children}
        </svg>
    );
}

export default SvgIconComponent;
