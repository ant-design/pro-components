import { DrawerForm } from '../../layouts/DrawerForm';
import { ModalForm } from '../../layouts/ModalForm';
import { StepsForm as ProStepsForm } from '../../layouts/StepsForm';
import { createSchemaForm, searchLayouts } from './createSchemaForm';
import { Embed, StepsForm } from './layoutType';

export type * from './typing';

/** Render a form from a JSON schema, including modal and multi-step layouts. */
const BetaSchemaForm = /* @__PURE__ */ createSchemaForm({
  ...searchLayouts,
  DrawerForm,
  StepForm: ProStepsForm.StepForm,
  StepsForm,
  ModalForm,
  Embed,
});

export default BetaSchemaForm;
