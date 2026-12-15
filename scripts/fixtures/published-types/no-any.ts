import type { ProColumns, ProFormColumnsType, ProFormProps } from '../../../es';
import { runFunction } from '../../../es';

type Row = { id: number; name: string };
type Assert<T extends true> = T;
type IsTyped<T> = 0 extends 1 & T ? false : true;
type RenderText<T extends { renderText?: unknown }> = NonNullable<
  T['renderText']
>;
type Cell = Parameters<RenderText<ProColumns<Row>>>;
type SchemaCell = Parameters<RenderText<ProFormColumnsType<Row>>>;
type Finish = Parameters<NonNullable<ProFormProps<Row>['onFinish']>>;
const result = runFunction((row: Row) => row.name, { id: 1, name: 'Alice' });

// Unlike a simple assignment, these checks also catch leaks from generic defaults.
export type PublicTypes = [
  Assert<IsTyped<Cell[0]>>,
  Assert<IsTyped<Cell[1]>>,
  Assert<IsTyped<SchemaCell[0]>>,
  Assert<IsTyped<Finish[0]>>,
  Assert<IsTyped<typeof result>>,
  Assert<typeof result extends string ? true : false>,
  Assert<Cell[1] extends Row ? true : false>,
  Assert<Finish[0] extends Row ? true : false>,
];
