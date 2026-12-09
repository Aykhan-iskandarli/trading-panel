import useLocalization from 'journal/assets/lang';
import './footer.style.scss';

function FooterComponent() {

    const translate = useLocalization();

    return (
        <div className='footer'>
            {translate('app_name')} {translate('app_subtitle')} · {new Date().getFullYear()}
        </div>
    );
}

export default FooterComponent;
