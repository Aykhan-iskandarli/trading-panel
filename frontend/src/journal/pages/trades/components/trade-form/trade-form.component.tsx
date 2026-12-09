import {useCallback, useEffect, useMemo, useState} from 'react';
import {AutoComplete, DatePicker, Form, Input, InputNumber, Modal, Segmented, Select, Switch} from 'antd';
import {AnimatePresence, motion, Transition} from 'framer-motion';
import dayjs from 'dayjs';
import {moodForOutcome} from 'journal/core/helpers/mascot';
import {groupResults, plannedRR} from 'journal/core/helpers/trade-stats';
import {formatPercent, formatRR} from 'journal/core/helpers/format';
import {successToast} from 'journal/core/shared/toast/toast';
import ButtonComponent from 'journal/core/shared/button/button.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import MascotBubbleComponent from 'journal/core/shared/mascot/mascot-bubble.component';
import {IMascotMood} from 'journal/core/shared/mascot/mascot';
import BreathingComponent from 'journal/core/shared/breathing/breathing.component';
import ChipSelectComponent from 'journal/core/shared/chip-select/chip-select.component';
import ChipSequenceComponent from 'journal/core/shared/chip-select/chip-sequence.component';
import useLocalization from 'journal/assets/lang';
import {useStore} from 'journal/store/store.config';
import TradeModel from '../../models/trade.model';
import {useCreateTrade, useUpdateTrade} from '../../actions/trades.mutation';
import {useGetTrades} from '../../actions/trades.query';
import ScreenshotUploadComponent from '../screenshot-upload/screenshot-upload.component';
import {
    accountTypes,
    confirmationOptions,
    fundSizes,
    instrumentOptions,
    outcomeLabelKey,
    outcomes,
    positions,
    postEmotions,
    postEmotionTone,
    preStates,
    preStateTone,
    setupOptions,
    timeframeOptions,
} from '../../trades.constants';
import {ITradeOutcome, ITradePayload, ITradePostEmotion, ITradePreState} from '../../trades.d';
import {ITradeForm, ITradeFormValues} from './trade-form.d';
import './trade-form.style.scss';

const emptyValues: Partial<ITradeFormValues> = {
    position: 'long',
    accountType: 'real',
    outcome: 'pending',
    tsMb: false,
    confirmations: [],
};

const WARNING_MS = 5000;

const toOptions = (items: string[]) => items.map((value) => ({value}));

const formatFundSize = (value: number) => `${value / 1000}k`;

const textOrNull = (value: string | null | undefined): string | null => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
};

const sectionMotion = (index: number) => ({
    initial: {opacity: 0, y: 16},
    animate: {opacity: 1, y: 0},
    transition: {delay: 0.08 + index * 0.06, duration: 0.4, ease: [0.16, 1, 0.3, 1]} as Transition,
});

function TradeFormComponent({open, trade, onClose, onSaved}: ITradeForm) {

    const translate = useLocalization();
    const profile = useStore('profile');
    const [form] = Form.useForm<ITradeFormValues>();

    const {mutate: createTrade, isLoading: creating} = useCreateTrade();
    const {mutate: updateTrade, isLoading: updating} = useUpdateTrade();

    const {data: trades} = useGetTrades();
    const outcome = Form.useWatch('outcome', form) as ITradeOutcome | undefined;
    const preTradeState = Form.useWatch('preTradeState', form) as ITradePreState | null | undefined;
    const postTradeEmotion = Form.useWatch('postTradeEmotion', form) as ITradePostEmotion | null | undefined;

    // Riskli vəziyyət seçiləndə xarakter bir neçə saniyə "əminsən?" baxışı ilə soruşur.
    const [warning, setWarning] = useState<string | null>(null);
    const [breathingOffer, setBreathingOffer] = useState<boolean>(false);
    const [breathingOpen, setBreathingOpen] = useState<boolean>(false);

    useEffect(() => {
        if (preTradeState !== 'fomo' && preTradeState !== 'risky') {
            setWarning(null);
            return;
        }
        const group = groupResults(trades ?? [], (i) => i.preTradeState).find((i) => i.key === preTradeState);
        const state = translate(`pre_${preTradeState}`);
        setWarning(group && group.count >= 3
            ? translate('psych_warning_stats', {state, rate: formatPercent(group.winRate)})
            : translate('psych_warning', {state}));
        const timeout = window.setTimeout(() => setWarning(null), WARNING_MS);
        return () => window.clearTimeout(timeout);
    }, [preTradeState, trades, translate]);

    useEffect(() => {
        setBreathingOffer(postTradeEmotion === 'regret' || postTradeEmotion === 'angry');
    }, [postTradeEmotion]);

    const handleStartBreathing = useCallback(
        () => {
            setBreathingOffer(false);
            setBreathingOpen(true);
        },
        [],
    );

    const handleSkipBreathing = useCallback(
        () => {
            setBreathingOffer(false);
        },
        [],
    );

    const handleCloseBreathing = useCallback(
        () => {
            setBreathingOpen(false);
        },
        [],
    );
    const accountType = Form.useWatch('accountType', form);
    const entry = Form.useWatch('entry', form);
    const stopLoss = Form.useWatch('stopLoss', form);
    const takeProfit = Form.useWatch('takeProfit', form);

    const rr = useMemo(
        () => plannedRR(new TradeModel({entry, stopLoss, takeProfit})),
        [entry, stopLoss, takeProfit],
    );

    // Modal hər açılanda (destroyOnClose) forma bu dəyərlərlə təzədən qurulur.
    const initialValues = useMemo<Partial<ITradeFormValues>>(
        () => (trade
            ? {...trade, openedAt: trade.openedAt ? dayjs(trade.openedAt) : null}
            : {...emptyValues, openedAt: dayjs()}),
        // `open` — yeni trade üçün açılış vaxtı hər dəfə "indi" olsun.
        [trade, open],
    );

    const handleFinish = useCallback(
        (values: ITradeFormValues) => {
            const funded = values.accountType === 'funded';
            const post: ITradePayload = {
                ...values,
                instrument: textOrNull(values.instrument)?.toUpperCase() ?? null,
                openedAt: values.openedAt ? values.openedAt.toISOString() : null,
                fundName: funded ? textOrNull(values.fundName) : null,
                fundSize: funded ? values.fundSize ?? null : null,
                entry: values.entry ?? null,
                stopLoss: values.stopLoss ?? null,
                takeProfit: values.takeProfit ?? null,
                pnl: values.pnl ?? null,
                setupType: values.setupType ?? null,
                entryTimeframe: values.entryTimeframe ?? null,
                tsMb: values.tsMb ?? false,
                entryModel: textOrNull(values.entryModel),
                confirmations: values.confirmations ?? [],
                screenshot: values.screenshot ?? null,
                preTradeState: values.preTradeState ?? null,
                postTradeEmotion: values.postTradeEmotion ?? null,
                notes: textOrNull(values.notes),
            };

            if (trade) {
                updateTrade({id: trade.id, post}, {
                    onSuccess: (saved) => {
                        successToast(translate('trades_updated'));
                        onClose();
                        onSaved?.(saved);
                    },
                });
                return;
            }
            createTrade(post, {
                onSuccess: (saved) => {
                    successToast(translate('trades_saved'));
                    onClose();
                    onSaved?.(saved);
                },
            });
        },
        [trade, updateTrade, createTrade, translate, onClose, onSaved],
    );

    const handleSubmit = useCallback(
        () => {
            form.submit();
        },
        [form],
    );

    const positionOptions = useMemo(
        () => positions.map((value) => ({
            value,
            label: <span className={`trade-form__chip trade-form__chip--${value}`}>{translate(`trade_position_${value}`)}</span>,
        })),
        [translate],
    );

    const accountOptions = useMemo(
        () => accountTypes.map((value) => ({value, label: translate(`trade_account_${value}`)})),
        [translate],
    );

    const fundSizeOptions = useMemo(
        () => fundSizes.map((value) => ({value, label: formatFundSize(value)})),
        [],
    );

    const outcomeOptions = useMemo(
        () => outcomes.map((value) => ({
            value,
            label: <span className={`trade-form__chip trade-form__chip--${value}`}>{translate(outcomeLabelKey[value])}</span>,
        })),
        [translate],
    );

    const setupChips = useMemo(
        () => setupOptions.map((value) => ({value, label: value})),
        [],
    );

    const timeframeChips = useMemo(
        () => timeframeOptions.map((value) => ({value, label: value})),
        [],
    );

    const preStateOptions = useMemo(
        () => preStates.map((value) => ({value, label: translate(`pre_${value}`), tone: preStateTone[value]})),
        [translate],
    );

    const postEmotionOptions = useMemo(
        () => postEmotions.map((value) => ({value, label: translate(`post_${value}`), tone: postEmotionTone[value]})),
        [translate],
    );

    const mood: IMascotMood = warning ? 'skeptical' : outcome ? moodForOutcome[outcome] : 'focus';

    return (
        <Modal
            open={open}
            onCancel={onClose}
            width={900}
            destroyOnClose
            // Nəfəs məşqi açıq olanda Escape yalnız onu bağlasın, doldurulmuş forma itməsin.
            keyboard={!breathingOpen}
            className='trade-form'
            title={(
                <div className='trade-form__title'>
                    <span>{translate(trade ? 'trades_edit' : 'trades_add')}</span>
                    {profile
                        ? (
                            <span className='trade-form__mascot'>
                                <span className='trade-form__warning'>
                                    <MascotBubbleComponent text={warning} placement='left'/>
                                </span>
                                <MascotComponent gender={profile.gender} mood={mood} size={74} label={translate('mascot_label')}/>
                            </span>
                        )
                        : null
                    }
                </div>
            )}
            footer={(
                <div className='trade-form__footer'>
                    <ButtonComponent onClick={onClose}>{translate('cancel')}</ButtonComponent>
                    <ButtonComponent type='primary' gradient loading={creating || updating} onClick={handleSubmit}>
                        {translate('save')}
                    </ButtonComponent>
                </div>
            )}
        >
            <Form<ITradeFormValues>
                form={form}
                layout='vertical'
                initialValues={initialValues}
                onFinish={handleFinish}
                requiredMark={false}
                className='trade-form__form'
            >
                <div className='trade-form__grid'>
                    <motion.section className='trade-form__section' {...sectionMotion(0)}>
                        <h4 className='trade-form__section-title'>{translate('trade_section_main')}</h4>
                        <Form.Item
                            name='instrument'
                            label={translate('trade_instrument')}
                            rules={[{required: true, whitespace: true, message: translate('trade_instrument_required')}]}
                        >
                            <AutoComplete options={toOptions(instrumentOptions)} filterOption placeholder='XAUUSD'/>
                        </Form.Item>
                        <Form.Item name='openedAt' label={translate('trade_opened_at')}>
                            <DatePicker showTime format='DD.MM.YYYY HH:mm' className='w-100'/>
                        </Form.Item>
                        <Form.Item name='position' label={translate('trade_position')}>
                            <Segmented options={positionOptions} block/>
                        </Form.Item>
                        <Form.Item name='accountType' label={translate('trade_account_type')}>
                            <Segmented options={accountOptions} block/>
                        </Form.Item>
                        {accountType === 'funded'
                            ? (
                                <motion.div className='trade-form__row' initial={{opacity: 0, y: -8}} animate={{opacity: 1, y: 0}}>
                                    <Form.Item name='fundName' label={translate('trade_fund_name')}>
                                        <Input placeholder='FTMO'/>
                                    </Form.Item>
                                    <Form.Item name='fundSize' label={translate('trade_fund_size')}>
                                        <Select
                                            options={fundSizeOptions}
                                            placeholder={translate('trade_fund_size_placeholder')}
                                            allowClear
                                        />
                                    </Form.Item>
                                </motion.div>
                            )
                            : null
                        }
                    </motion.section>

                    <motion.section className='trade-form__section' {...sectionMotion(1)}>
                        <h4 className='trade-form__section-title'>
                            {translate('trade_section_prices')}
                            <span className='trade-form__rr'>
                                {translate('trade_planned_rr')}: <b>{formatRR(rr)}</b>
                            </span>
                        </h4>
                        <Form.Item name='entry' label={translate('trade_entry')}>
                            <InputNumber className='w-100' step={0.0001}/>
                        </Form.Item>
                        <div className='trade-form__row'>
                            <Form.Item name='stopLoss' label={translate('trade_stop_loss')}>
                                <InputNumber className='w-100 trade-form__input--loss' step={0.0001}/>
                            </Form.Item>
                            <Form.Item name='takeProfit' label={translate('trade_take_profit')}>
                                <InputNumber className='w-100 trade-form__input--profit' step={0.0001}/>
                            </Form.Item>
                        </div>
                        <Form.Item name='outcome' label={translate('trade_outcome')}>
                            <Segmented options={outcomeOptions} block/>
                        </Form.Item>
                        <Form.Item name='pnl' label={translate('trade_pnl')} extra={translate('trade_pnl_hint')}>
                            <InputNumber min={0} prefix='$' className='w-100' disabled={outcome === 'pending'}/>
                        </Form.Item>
                    </motion.section>

                    <motion.section className='trade-form__section' {...sectionMotion(2)}>
                        <h4 className='trade-form__section-title'>{translate('trade_section_setup')}</h4>
                        <Form.Item name='setupType' label={translate('trade_setup_type')}>
                            <ChipSelectComponent options={setupChips} ariaLabel={translate('trade_setup_type')}/>
                        </Form.Item>
                        <Form.Item
                            name='confirmations'
                            label={translate('trade_confirmations')}
                            extra={translate('trade_confirmations_hint')}
                        >
                            <ChipSequenceComponent options={confirmationOptions} ariaLabel={translate('trade_confirmations')}/>
                        </Form.Item>
                        <Form.Item name='entryTimeframe' label={translate('trade_entry_timeframe')}>
                            <ChipSelectComponent options={timeframeChips} ariaLabel={translate('trade_entry_timeframe')}/>
                        </Form.Item>
                        <div className='trade-form__row trade-form__row--model'>
                            <Form.Item name='entryModel' label={translate('trade_entry_model')}>
                                <Input/>
                            </Form.Item>
                            <Form.Item name='tsMb' label={translate('trade_ts_mb')} valuePropName='checked'>
                                <Switch/>
                            </Form.Item>
                        </div>
                    </motion.section>

                    <motion.section className='trade-form__section' {...sectionMotion(3)}>
                        <h4 className='trade-form__section-title'>{translate('trade_section_screenshot')}</h4>
                        <Form.Item name='screenshot'>
                            <ScreenshotUploadComponent/>
                        </Form.Item>
                    </motion.section>

                    <motion.section className='trade-form__section trade-form__section--wide' {...sectionMotion(4)}>
                        <h4 className='trade-form__section-title'>{translate('trade_section_mind')}</h4>
                        <div className='trade-form__row'>
                            <Form.Item name='preTradeState' label={translate('trade_pre_state')}>
                                <ChipSelectComponent options={preStateOptions} ariaLabel={translate('trade_pre_state')} fill/>
                            </Form.Item>
                            <div>
                                <Form.Item name='postTradeEmotion' label={translate('trade_post_emotion')}>
                                    <ChipSelectComponent options={postEmotionOptions} ariaLabel={translate('trade_post_emotion')} fill/>
                                </Form.Item>
                                <AnimatePresence>
                                    {breathingOffer
                                        ? (
                                            <motion.div
                                                className='trade-form__breathing-offer'
                                                initial={{opacity: 0, height: 0}}
                                                animate={{opacity: 1, height: 'auto'}}
                                                exit={{opacity: 0, height: 0}}
                                            >
                                                <span>{translate('psych_breathing_offer')}</span>
                                                <div className='trade-form__breathing-actions'>
                                                    <ButtonComponent size='small' type='primary' onClick={handleStartBreathing}>
                                                        {translate('psych_breathing_start')}
                                                    </ButtonComponent>
                                                    <ButtonComponent size='small' type='text' onClick={handleSkipBreathing}>
                                                        {translate('psych_breathing_skip')}
                                                    </ButtonComponent>
                                                </div>
                                            </motion.div>
                                        )
                                        : null
                                    }
                                </AnimatePresence>
                            </div>
                        </div>
                        <Form.Item name='notes' label={translate('trade_notes')}>
                            <Input.TextArea autoSize={{minRows: 3, maxRows: 6}}/>
                        </Form.Item>
                    </motion.section>
                </div>
            </Form>
            {profile ? <BreathingComponent open={breathingOpen} gender={profile.gender} onClose={handleCloseBreathing}/> : null}
        </Modal>
    );
}

export default TradeFormComponent;
