import assert from 'node:assert/strict';
import { bundleEntry } from './performance/bundleEntry.mjs';

for (const [name, entry] of [
  ['ProFormText', './src/form'],
  ['ProFormText from package root', './src'],
  ['ProForm', './src/form'],
  ['ProFormGroup', './src/form'],
  ['BetaSchemaForm', './src/form'],
]) {
  const importedName = name.split(' ')[0];
  const bundle = await bundleEntry(
    `import { ${importedName} } from '${entry}'; export { ${importedName} };`,
  );
  const modules = bundle.modules.filter((path) => path.startsWith('src/form/'));
  console.log(
    `${name}: ${bundle.bytes} initial bytes, ${modules.length} form modules`,
  );
  if (importedName !== 'BetaSchemaForm') {
    assert(!modules.some((path) => path.includes('components/SchemaForm/')));
  }
  if (importedName === 'ProFormText') {
    assert(
      !modules.includes('src/form/components/List/index.tsx'),
      'A text field must not retain the FormList implementation',
    );
    assert(!modules.includes('src/form/BaseForm/BaseForm.tsx'));
    assert(
      !modules.some((module) => module.includes('LightFilter/LightWrapper')),
      'A text field must not retain LightWrapper in the initial chunk',
    );
    assert(
      !modules.some((module) =>
        module.includes('LightFilter/LightFilterPopoverField'),
      ),
      'LightFilter popover field path must not be in the ProFormText initial chunk',
    );
    assert(
      !modules.includes('src/form/components/Dependency/index.tsx'),
      'A text field must not retain ProFormDependency in the initial chunk',
    );
    assert(
      !modules.includes(
        'src/form/components/FormItem/proFormFieldDependencyBranch.tsx',
      ),
      'Dependency branch must be lazy-loaded',
    );
  }
  if (importedName === 'ProFormGroup') {
    assert(
      !modules.includes('src/form/BaseForm/BaseForm.tsx'),
      'Importing ProFormGroup must not retain BaseForm',
    );
  }
}
