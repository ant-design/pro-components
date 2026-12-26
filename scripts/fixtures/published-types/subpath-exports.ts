import { frFRIntl } from '@ant-design/pro-components/locale';
import { proComponentsLocales } from '@ant-design/pro-components/locale-plugin';
import {
  extractAllProStyle,
  extractProStyle,
} from '@ant-design/pro-components/static-style-extract';
import type { ProColumns } from '@ant-design/pro-components/table/core';
import ProTable from '@ant-design/pro-components/table/core';
import { DragSortTable } from '@ant-design/pro-components/table/drag-sort';
import { EditableProTable } from '@ant-design/pro-components/table/editable';

proComponentsLocales({ locale: false });
proComponentsLocales({ locale: ['zh-CN', 'en-US'] });
// @ts-expect-error Only supported locale names are accepted.
proComponentsLocales({ locale: 'not-a-locale' });

type Row = { id: number };

const columns: ProColumns<Row>[] = [{ dataIndex: 'id' }];

export {
  columns,
  DragSortTable,
  EditableProTable,
  extractAllProStyle,
  extractProStyle,
  frFRIntl,
  ProTable,
};
