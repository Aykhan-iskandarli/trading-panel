import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

// Trading journal: a notebook with a rising line.
function JournalIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6z'/>
            <path d='M6 3.5v17M3.5 7.5H6M3.5 12H6M3.5 16.5H6'/>
            <path d='M9 15l2.5-3 2 1.5L16 10'/>
        </SvgIconComponent>
    );
}

export default JournalIcon;
