import {ChangeEvent, useCallback, useRef, useState} from 'react';
import {Col, Form, Input, InputNumber, Popconfirm, Row, Select} from 'antd';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {useStore} from 'journal/store/store.config';
import {setLocale, setMonthlyTarget, setProfile} from 'journal/store/store.reducer';
import {downloadJson} from 'journal/core/helpers/format';
import {errorToast, successToast} from 'journal/core/shared/toast/toast';
import ButtonComponent from 'journal/core/shared/button/button.component';
import CardComponent from 'journal/core/shared/card/card.component';
import PageHeaderComponent from 'journal/core/shared/page-header/page-header.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import {IMascotGender} from 'journal/core/shared/mascot/mascot';
import {useGetTrades} from 'journal/pages/trades/actions/trades.query';
import {useImportTrades} from 'journal/pages/trades/actions/trades.mutation';
import useLocalization from 'journal/assets/lang';
import {ILang} from 'journal/assets/lang/lang';
import SlidersIcon from 'journal/assets/images/icons/sliders.icon';
import UsersIcon from 'journal/assets/images/icons/users.icon';
import DatabaseIcon from 'journal/assets/images/icons/database.icon';
import DownloadIcon from 'journal/assets/images/icons/download.icon';
import UploadIcon from 'journal/assets/images/icons/upload.icon';
import TrashIcon from 'journal/assets/images/icons/trash.icon';
import {ISettingsForm} from './settings';
import './settings.style.scss';

const genders: IMascotGender[] = ['male', 'female'];

function SettingsComponent() {

    const translate = useLocalization();
    const dispatch = useDispatch();
    const profile = useStore('profile');
    const languages = useStore('languages');
    const locale = useStore('locale');
    const monthlyTarget = useStore('monthlyTarget');
    const [form] = Form.useForm<ISettingsForm>();
    const fileRef = useRef<HTMLInputElement>(null);

    const {data: trades} = useGetTrades();
    const {mutate: importTrades, isLoading: importing} = useImportTrades();

    const [gender, setGender] = useState<IMascotGender>(profile?.gender ?? 'male');

    const handleSave = useCallback(
        ({name, monthlyTarget: target}: ISettingsForm) => {
            dispatch(setProfile({name: name.trim(), gender}));
            dispatch(setMonthlyTarget(target ? target : null));
            successToast(translate('settings_saved'));
        },
        [dispatch, gender, translate],
    );

    const handleLangChange = useCallback(
        (value: ILang) => {
            dispatch(setLocale(value));
        },
        [dispatch],
    );

    const handleExport = useCallback(
        () => {
            downloadJson(trades ?? [], `trades-${new Date().toISOString().slice(0, 10)}.json`);
        },
        [trades],
    );

    const handlePickFile = useCallback(
        () => {
            fileRef.current?.click();
        },
        [],
    );

    const handleImport = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) {
                return;
            }
            file.text()
                .then((text) => {
                    const parsed = JSON.parse(text);
                    if (!Array.isArray(parsed)) {
                        throw new Error('not_array');
                    }
                    importTrades(parsed, {
                        onSuccess: (count) => successToast(translate('settings_imported', {count})),
                    });
                })
                .catch(() => errorToast(translate('settings_import_error')));
        },
        [importTrades, translate],
    );

    const handleReset = useCallback(
        () => {
            importTrades([], {
                onSuccess: () => successToast(translate('settings_reset_done')),
            });
        },
        [importTrades, translate],
    );

    return (
        <div className='settings'>
            <PageHeaderComponent
                title={translate('settings_title')}
                subtitle={translate('settings_subtitle')}
                icon={<SlidersIcon size={22}/>}
            />

            <Row gutter={[20, 20]}>
                <Col xs={24} lg={14}>
                    <CardComponent title={translate('settings_profile')} icon={<UsersIcon size={18}/>}>
                        <Form<ISettingsForm>
                            form={form}
                            layout='vertical'
                            initialValues={{name: profile?.name ?? '', monthlyTarget}}
                            onFinish={handleSave}
                            requiredMark={false}
                        >
                            <Form.Item
                                name='name'
                                label={translate('settings_name')}
                                rules={[{required: true, whitespace: true, message: translate('welcome_name_required')}]}
                            >
                                <Input maxLength={30} autoComplete='given-name'/>
                            </Form.Item>

                            <Form.Item label={translate('settings_character')}>
                                <div className='settings__characters' role='radiogroup' aria-label={translate('settings_character')}>
                                    {genders.map((value) => {
                                        const selected = value === gender;
                                        const classes = classNames({
                                            'settings__character': true,
                                            'settings__character--selected': selected,
                                        });
                                        return (
                                            <button
                                                key={value}
                                                type='button'
                                                role='radio'
                                                aria-checked={selected}
                                                className={classes}
                                                onClick={() => setGender(value)}
                                            >
                                                <MascotComponent
                                                    gender={value}
                                                    mood={selected ? 'happy' : 'idle'}
                                                    size={130}
                                                    label={translate(value === 'male' ? 'welcome_male' : 'welcome_female')}
                                                />
                                                <span>{translate(value === 'male' ? 'welcome_male' : 'welcome_female')}</span>
                                                {selected
                                                    ? <motion.span layoutId='settings-selected' className='settings__character-ring'/>
                                                    : null
                                                }
                                            </button>
                                        );
                                    })}
                                </div>
                            </Form.Item>

                            <Form.Item label={translate('settings_language')}>
                                <Select
                                    value={(locale?.lang_key ?? 'az') as ILang}
                                    options={languages.map((item) => ({value: item.key, label: item.value}))}
                                    onChange={handleLangChange}
                                    className='settings__lang'
                                />
                            </Form.Item>

                            <Form.Item
                                name='monthlyTarget'
                                label={translate('settings_monthly_target')}
                                extra={translate('settings_monthly_target_hint')}
                            >
                                <InputNumber min={0} step={100} prefix='$' className='settings__target' placeholder='2000'/>
                            </Form.Item>

                            <ButtonComponent type='primary' gradient htmlType='submit'>
                                {translate('save')}
                            </ButtonComponent>
                        </Form>
                    </CardComponent>
                </Col>

                <Col xs={24} lg={10}>
                    <CardComponent title={translate('settings_data')} icon={<DatabaseIcon size={18}/>} delay={0.1}>
                        <div className='settings__data'>
                            <div className='settings__data-row'>
                                <div>
                                    <h4>{translate('settings_export')}</h4>
                                    <p>{translate('settings_export_desc')}</p>
                                </div>
                                <ButtonComponent icon={<DownloadIcon size={16}/>} onClick={handleExport} disabled={!trades?.length}>
                                    {translate('settings_export')}
                                </ButtonComponent>
                            </div>

                            <div className='settings__data-row'>
                                <div>
                                    <h4>{translate('settings_import')}</h4>
                                    <p>{translate('settings_import_desc')}</p>
                                </div>
                                <ButtonComponent icon={<UploadIcon size={16}/>} onClick={handlePickFile} loading={importing}>
                                    {translate('settings_import')}
                                </ButtonComponent>
                                <input
                                    ref={fileRef}
                                    type='file'
                                    accept='application/json,.json'
                                    className='settings__file'
                                    onChange={handleImport}
                                    tabIndex={-1}
                                    aria-hidden='true'
                                />
                            </div>

                            <div className='settings__data-row settings__data-row--danger'>
                                <div>
                                    <h4>{translate('settings_reset')}</h4>
                                    <p>{translate('settings_reset_desc')}</p>
                                </div>
                                <Popconfirm
                                    title={translate('settings_reset_confirm')}
                                    okText={translate('delete')}
                                    cancelText={translate('cancel')}
                                    okButtonProps={{danger: true}}
                                    onConfirm={handleReset}
                                >
                                    <ButtonComponent danger icon={<TrashIcon size={16}/>} disabled={!trades?.length}>
                                        {translate('settings_reset')}
                                    </ButtonComponent>
                                </Popconfirm>
                            </div>
                        </div>
                    </CardComponent>
                </Col>
            </Row>
        </div>
    );
}

export default SettingsComponent;
