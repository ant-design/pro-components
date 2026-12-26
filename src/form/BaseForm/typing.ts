import type { FormInstance } from 'antd';
import type { ProFormInstanceType } from '../../utils/components/ProFormContext';

export type ProFormInstance<T = Record<string, unknown>> = FormInstance<T> &
  ProFormInstanceType<T>;

export type ProFormRef<T = Record<string, unknown>> = ProFormInstance<T> & {
  nativeElement?: HTMLElement;
  focus?: () => void;
};

export type SyncToUrl<T> = boolean | ((values: T, type: 'get' | 'set') => T);
