import {useCallback, useEffect, useState} from 'react';
import {Button, Modal, Switch} from 'antd';
import {useGetAccess} from 'core/auth/auth.query';
import {useSaveMemberFeatures} from 'core/auth/auth.mutation';
import {IFeature} from 'core/auth/access.model';
import {errorToast, successToast} from 'core/shared/toast/toast';
import useLocalization from 'assets/lang';
import {useAccessSettingsStyles} from './access-settings.style';
import {IAccessSettings} from './access-settings';

// Admins (the Telegram group's owner and admins): which parts of the panel members see.
function AccessSettingsComponent({open, onClose}: IAccessSettings) {
    const classes = useAccessSettingsStyles();
    const translate = useLocalization();
    const {data} = useGetAccess();
    const save = useSaveMemberFeatures();
    const [chosen, setChosen] = useState<IFeature[]>([]);

    useEffect(() => {
        if (open && data) {
            setChosen(data.memberFeatures);
        }
    }, [open, data]);

    const handleToggle = useCallback((feature: IFeature, on: boolean) => {
        setChosen((prev) => (on ? [...prev, feature] : prev.filter((f) => f !== feature)));
    }, []);

    const handleSave = useCallback(() => {
        save.mutate(chosen, {
            onSuccess: () => {
                successToast(translate('access_saved'));
                onClose();
            },
            onError: () => errorToast(translate('access_failed')),
        });
    }, [save, chosen, translate, onClose]);

    return (
        <Modal open={open} onCancel={onClose} title={translate('access_title')} width={480}
               footer={[
                   <Button key='cancel' onClick={onClose}>{translate('cancel')}</Button>,
                   <Button key='save' type='primary' loading={save.isLoading} onClick={handleSave}>{translate('save')}</Button>,
               ]}>
            <p className={classes.intro}>{translate('access_intro')}</p>
            <div className={classes.row}>
                <div>
                    <b>{translate('nav_chart')}</b>
                    <span>{translate('access_chart_always')}</span>
                </div>
                <Switch checked disabled/>
            </div>
            {(data?.all ?? []).map((feature) => (
                <label key={feature} className={classes.row}>
                    <div>
                        <b>{translate(`access_f_${feature}`)}</b>
                        <span>{translate(`access_f_${feature}_hint`)}</span>
                    </div>
                    <Switch checked={chosen.includes(feature)} onChange={(on) => handleToggle(feature, on)}/>
                </label>
            ))}
            <p className={classes.note}>{translate('access_admin_note')}</p>
        </Modal>
    );
}

export default AccessSettingsComponent;
