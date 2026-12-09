import {ReactNode} from 'react';
import {ButtonProps} from 'antd';

export interface IButton extends Omit<ButtonProps, 'type'> {
    type?: 'primary' | 'default' | 'text' | 'link' | 'dashed';
    outline?: boolean;
    gradient?: boolean;
    children: ReactNode;
}
