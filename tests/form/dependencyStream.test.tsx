import { ProForm, ProFormText } from '@ant-design/pro-components';
import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { expect, it } from 'vitest';

it('streams dependent fields before hydration', async () => {
  const html = await new Promise<string>((resolve, reject) => {
    const output = new PassThrough();
    let markup = '';
    output.setEncoding('utf8');
    output.on('data', (chunk) => {
      markup += chunk;
    });
    output.on('error', reject);
    output.on('end', () => resolve(markup));
    const stream = renderToPipeableStream(
      <ProForm submitter={false}>
        <ProFormText name="source" />
        <ProFormText
          name="target"
          dependencies={['source']}
          fieldProps={{ id: 'dependent-input' }}
        />
      </ProForm>,
      { onAllReady: () => stream.pipe(output), onError: reject },
    );
  });
  expect(html).toContain('id="dependent-input"');
});
