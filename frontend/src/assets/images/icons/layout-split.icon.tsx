import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

// Two charts one above the other.
function LayoutSplitIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <rect x='4' y='4' width='16' height='16' rx='2.5'/>
            <path d='M4 12h16'/>
        </SvgIconComponent>
    );
}

export default LayoutSplitIcon;
