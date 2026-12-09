import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function CollapseIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M9 4v5H4'/>
            <path d='M15 4v5h5'/>
            <path d='M9 20v-5H4'/>
            <path d='M15 20v-5h5'/>
        </SvgIconComponent>
    );
}

export default CollapseIcon;
