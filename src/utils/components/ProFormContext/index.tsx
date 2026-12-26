import type { FormInstance } from 'antd';
import React from 'react';
import type { NamePath } from '../../antdTypes';

export type ProFormInstanceType<T> = {
  /**
   * 获取被 ProForm 格式化后的所有数据
   * @param nameList boolean
   * @returns T
   *
   * @example  getFieldsFormatValue() ->返回所有数据
   * @example  getFieldsFormatValue(true) ->返回所有数据，即使没有被 form 托管的
   */
  getFieldsFormatValue?: (
    nameList?: true,
    omitNil?: boolean,
    transformNil?: boolean,
  ) => T;
  /**
   * 获取被 ProForm 格式化后的单个数据
   * @param nameList (string|number)[]
   * @returns T
   *
   * @example {a:{b:value}} -> getFieldFormatValue(['a', 'b']) -> value
   */
  getFieldFormatValue?: <K extends keyof T>(
    nameList?: K | [K] | NamePath,
  ) => unknown extends T ? unknown : T[K];
  /**
   * 获取被 ProForm 格式化后的单个数据, 包含他的 name
   * @param nameList (string|number)[]
   * @returns T
   *
   * @example {a:{b:value}}->getFieldFormatValueObject(['a','b'])->{a:{b:value}}
   */
  getFieldFormatValueObject?: (
    nameList?: NamePath,
    omitNil?: boolean,
    transformNil?: boolean,
  ) => T;
  /**
   *验字段后返回格式化之后的所有数据
   * @param nameList (string|number)[]
   * @returns T
   *
   * @example validateFieldsReturnFormatValue -> {a:{b:value}}
   */
  validateFieldsReturnFormatValue?: (nameList?: NamePath[]) => Promise<T>;
};

export const ProFormContext = React.createContext<
  ProFormInstanceType<unknown> & {
    formRef?: React.MutableRefObject<FormInstance>;
  }
>({});
