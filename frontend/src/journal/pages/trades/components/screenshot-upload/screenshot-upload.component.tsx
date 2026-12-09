import {ChangeEvent, DragEvent, KeyboardEvent, useCallback, useEffect, useRef, useState} from 'react';
import {Image} from 'antd';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import {compressImage} from 'journal/core/helpers/image';
import {errorToast} from 'journal/core/shared/toast/toast';
import useLocalization from 'journal/assets/lang';
import UploadIcon from 'journal/assets/images/icons/upload.icon';
import TrashIcon from 'journal/assets/images/icons/trash.icon';
import {IScreenshotUpload} from './screenshot-upload.d';
import './screenshot-upload.style.scss';

// Trade şəkli: sürüşdürüb buraxmaq, klikləyib seçmək və ya Ctrl+V ilə yapışdırmaq.
// Form.Item ilə işləyir (value / onChange). Şəkil sıxılıb data URL kimi saxlanılır.
function ScreenshotUploadComponent({value, onChange}: IScreenshotUpload) {

    const translate = useLocalization();
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState<boolean>(false);
    const [busy, setBusy] = useState<boolean>(false);

    const handleFile = useCallback(
        (file: Blob | null | undefined) => {
            if (!file) {
                return;
            }
            setBusy(true);
            compressImage(file)
                .then((dataUrl) => onChange?.(dataUrl))
                .catch(() => errorToast(translate('trade_screenshot_invalid')))
                .finally(() => setBusy(false));
        },
        [onChange, translate],
    );

    // Modal açıq olanda (komponent yalnız onda mount olur) buferdən şəkil yapışdırmaq olur.
    useEffect(() => {
        const handlePaste = (event: ClipboardEvent) => {
            const item = [...(event.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
            if (item) {
                event.preventDefault();
                handleFile(item.getAsFile());
            }
        };
        window.addEventListener('paste', handlePaste);
        return () => window.removeEventListener('paste', handlePaste);
    }, [handleFile]);

    const handlePick = useCallback(
        () => {
            inputRef.current?.click();
        },
        [],
    );

    const handleKeyDown = useCallback(
        (event: KeyboardEvent<HTMLDivElement>) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                handlePick();
            }
        },
        [handlePick],
    );

    const handleInputChange = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            handleFile(event.target.files?.[0]);
            event.target.value = '';
        },
        [handleFile],
    );

    const handleDragOver = useCallback(
        (event: DragEvent<HTMLDivElement>) => {
            event.preventDefault();
            setDragging(true);
        },
        [],
    );

    const handleDragLeave = useCallback(
        () => {
            setDragging(false);
        },
        [],
    );

    const handleDrop = useCallback(
        (event: DragEvent<HTMLDivElement>) => {
            event.preventDefault();
            setDragging(false);
            handleFile(event.dataTransfer.files?.[0]);
        },
        [handleFile],
    );

    const handleRemove = useCallback(
        () => {
            onChange?.(null);
        },
        [onChange],
    );

    const zoneClasses = classNames({
        'screenshot-upload__zone': true,
        'screenshot-upload__zone--dragging': dragging,
        'screenshot-upload__zone--busy': busy,
    });

    return (
        <div className='screenshot-upload'>
            <AnimatePresence mode='wait' initial={false}>
                {value
                    ? (
                        <motion.div
                            key='preview'
                            className='screenshot-upload__preview'
                            initial={{opacity: 0, scale: 0.95}}
                            animate={{opacity: 1, scale: 1}}
                            exit={{opacity: 0, scale: 0.95}}
                        >
                            <Image src={value} alt={translate('trade_screenshot')} className='screenshot-upload__image'/>
                            <div className='screenshot-upload__actions'>
                                <button type='button' className='screenshot-upload__action' onClick={handlePick}>
                                    <UploadIcon size={14}/>
                                    {translate('trade_screenshot_replace')}
                                </button>
                                <button type='button' className='screenshot-upload__action screenshot-upload__action--danger' onClick={handleRemove}>
                                    <TrashIcon size={14}/>
                                    {translate('delete')}
                                </button>
                            </div>
                        </motion.div>
                    )
                    : (
                        <motion.div
                            key='zone'
                            className={zoneClasses}
                            role='button'
                            tabIndex={0}
                            onClick={handlePick}
                            onKeyDown={handleKeyDown}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            initial={{opacity: 0}}
                            animate={{opacity: 1}}
                            exit={{opacity: 0}}
                        >
                            <span className='screenshot-upload__icon'><UploadIcon size={22}/></span>
                            <span className='screenshot-upload__title'>{translate('trade_screenshot_hint')}</span>
                            <span className='screenshot-upload__sub'>{translate('trade_screenshot_paste')}</span>
                        </motion.div>
                    )
                }
            </AnimatePresence>
            <input
                ref={inputRef}
                type='file'
                accept='image/*'
                className='screenshot-upload__input'
                hidden
                onChange={handleInputChange}
                tabIndex={-1}
                aria-hidden='true'
            />
        </div>
    );
}

export default ScreenshotUploadComponent;
