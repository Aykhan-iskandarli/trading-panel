import useLocalization from 'assets/lang';
import {useLoaderStyles} from './loader.style';

function LoaderComponent() {

    const translate = useLocalization();
    const {loader, ring} = useLoaderStyles();

    return (
        <div className={loader} role='status' aria-label={translate('loading')}>
            <span className={ring}/>
        </div>
    );
}

export default LoaderComponent;
