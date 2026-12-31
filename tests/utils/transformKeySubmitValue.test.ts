import dayjs from 'dayjs';
import { describe, expect, it, vi } from 'vitest';
import type { DataFormatMapType } from '../../src/utils/transformKeySubmitValue';
import { transformKeySubmitValue } from '../../src/utils/transformKeySubmitValue';

describe('transformKeySubmitValue', () => {
  it('transforms single-level values', () => {
    const values = {
      name: 'John Doe',
    };
    const transforms = {
      name: (value: string) => ({ displayName: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      displayName: 'John Doe',
    });
  });

  it('transforms array values', () => {
    const values = {
      users: [{ name: 'John' }, { name: 'Alice' }],
    };
    const transforms = {
      'users.0.name': (value: string) => ({ displayName: value }),
      'users.1.name': (value: string) => ({ displayName: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      users: [{ displayName: 'John' }, { displayName: 'Alice' }],
    });
  });

  it('transforms nested object values', () => {
    const values = {
      company: {
        name: 'Acme Corp',
        employees: [{ name: 'Bob' }],
      },
    };
    const transforms = {
      'company.name': (value: string) => ({ companyName: value }),
      'company.employees.0.name': (value: string) => ({ employeeName: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      company: {
        companyName: 'Acme Corp',
        employees: [{ employeeName: 'Bob' }],
      },
    });
  });

  it('transforms date values', () => {
    const date = dayjs('2024-03-15');
    const values = {
      events: [
        {
          name: 'Conference',
          date,
        },
      ],
    };
    const transforms = {
      'events.0.name': (value: string) => ({ eventName: value }),
      'events.0.date': (value: string) => {
        return {
          timestamp: dayjs(value).valueOf(),
        };
      },
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      events: [
        {
          eventName: 'Conference',
          timestamp: date.valueOf(),
        },
      ],
    });
  });

  it('handles undefined values', () => {
    const values = {
      name: undefined,
      age: null,
    };
    const transforms = {
      name: (value: unknown) => ({ displayName: value }),
      age: (value: unknown) => ({ userAge: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      displayName: undefined,
      userAge: null,
    });
  });

  it('handles deep nested arrays', () => {
    const values = {
      departments: [
        {
          name: 'Engineering',
          teams: [
            {
              name: 'Frontend',
              members: [
                {
                  name: 'Alice',
                },
              ],
            },
          ],
        },
      ],
    };
    const transforms = {
      'departments.0.name': (value: string) => ({ deptName: value }),
      'departments.0.teams.0.name': (value: string) => ({ teamName: value }),
      'departments.0.teams.0.members.0.name': (value: string) => ({
        memberName: value,
      }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      departments: [
        {
          deptName: 'Engineering',
          teams: [
            {
              teamName: 'Frontend',
              members: [
                {
                  memberName: 'Alice',
                },
              ],
            },
          ],
        },
      ],
    });
  });

  it('handles mixed transforms at different levels', () => {
    const values = {
      org: {
        name: 'Acme',
        departments: [
          {
            name: 'Engineering',
            employees: [
              {
                name: 'Alice',
                role: 'Developer',
              },
            ],
          },
        ],
      },
    };
    const transforms = {
      'org.name': (value: string) => ({ orgName: value }),
      'org.departments.0.name': (value: string) => ({ deptName: value }),
      'org.departments.0.employees.0.name': (value: string) => ({
        employeeName: value,
      }),
      'org.departments.0.employees.0.role': (value: string) => ({
        jobTitle: value,
      }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      org: {
        orgName: 'Acme',
        departments: [
          {
            deptName: 'Engineering',
            employees: [
              {
                employeeName: 'Alice',
                jobTitle: 'Developer',
              },
            ],
          },
        ],
      },
    });
  });

  it('preserves non-transformed values', () => {
    const values = {
      name: 'John',
      age: 30,
      email: 'john@example.com',
    };
    const transforms = {
      name: (value: string) => ({ displayName: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      displayName: 'John',
      age: 30,
      email: 'john@example.com',
    });
  });

  it('handles array index transforms', () => {
    const values = {
      list: ['a', 'b', 'c'],
    };
    const transforms = {
      'list.0': (value: string) => value.toUpperCase(),
      'list.2': (value: string) => value.toUpperCase(),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      list: ['A', 'b', 'C'],
    });
  });

  // 新增测试用例

  it('handles empty transform configuration', () => {
    const values = {
      name: 'John',
      age: 30,
    };
    const transforms = {};
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      name: 'John',
      age: 30,
    });
  });

  it('handles transforms with undefined values in config', () => {
    const values = {
      name: 'John',
      age: 30,
    };
    const transforms = {
      name: (value: string) => ({ displayName: value }),
      age: undefined,
      email: null,
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      displayName: 'John',
      age: 30,
    });
  });

  it('handles non-object values', () => {
    const values = 'string value';
    const transforms = {
      name: (value: string) => ({ displayName: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toBe('string value');
  });

  it('handles null values', () => {
    const values = null;
    const transforms = {
      name: (value: string) => ({ displayName: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toBe(null);
  });

  it('handles complex nested object with multiple array levels', () => {
    const values = {
      company: {
        departments: [
          {
            name: 'Engineering',
            teams: [
              {
                name: 'Frontend',
                members: [
                  { name: 'Alice', skills: ['React', 'TypeScript'] },
                  { name: 'Bob', skills: ['Vue', 'JavaScript'] },
                ],
              },
              {
                name: 'Backend',
                members: [{ name: 'Charlie', skills: ['Node.js', 'Python'] }],
              },
            ],
          },
        ],
      },
    };
    const transforms = {
      'company.departments.0.teams.0.members.0.name': (value: string) => ({
        memberName: value,
      }),
      'company.departments.0.teams.0.members.1.name': (value: string) => ({
        memberName: value,
      }),
      'company.departments.0.teams.1.members.0.name': (value: string) => ({
        memberName: value,
      }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      company: {
        departments: [
          {
            name: 'Engineering',
            teams: [
              {
                name: 'Frontend',
                members: [
                  { memberName: 'Alice', skills: ['React', 'TypeScript'] },
                  { memberName: 'Bob', skills: ['Vue', 'JavaScript'] },
                ],
              },
              {
                name: 'Backend',
                members: [
                  { memberName: 'Charlie', skills: ['Node.js', 'Python'] },
                ],
              },
            ],
          },
        ],
      },
    });
  });

  it('handles transforms that return primitive values', () => {
    const values = {
      numbers: [1, 2, 3, 4, 5],
      text: 'hello world',
    };
    const transforms = {
      'numbers.0': (value: number) => value * 10,
      'numbers.2': (value: number) => value * 100,
      text: (value: string) => value.toUpperCase(),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      numbers: [10, 2, 300, 4, 5],
      text: 'HELLO WORLD',
    });
  });

  it('handles transforms that return arrays', () => {
    const values = {
      user: {
        name: 'John',
        hobbies: ['reading', 'gaming'],
      },
    };
    const transforms = {
      'user.hobbies': (value: string[]) =>
        value.map((hobby) => hobby.toUpperCase()),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      user: {
        name: 'John',
        hobbies: ['READING', 'GAMING'],
      },
    });
  });

  it('handles transforms with non-existent paths', () => {
    const values = {
      name: 'John',
      age: 30,
    };
    const transforms = {
      'non.existent.path': (value: unknown) => ({ found: value }),
      'also.non.existent': (value: unknown) => ({ found: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      name: 'John',
      age: 30,
    });
  });

  it('handles transforms with mixed path formats', () => {
    const values = {
      user: {
        profile: {
          name: 'John',
          contact: {
            email: 'john@example.com',
            phone: '123-456-7890',
          },
        },
      },
    };
    const transforms = {
      // 点号路径格式
      'user.profile.name': (value: string) => ({ displayName: value }),
      'user.profile.contact.email': (value: string) => ({ userEmail: value }),
      // 传统嵌套对象格式
      user: {
        profile: {
          contact: {
            phone: (value: string) => ({ userPhone: value }),
          },
        },
      },
    };
    // 传统嵌套对象格式的转换结果会被合并到根级别
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      user: {
        profile: {
          displayName: 'John',
          contact: {
            userEmail: 'john@example.com',
          },
        },
      },
      userPhone: '123-456-7890',
    });
  });

  it('handles transforms that return objects with nested structure', () => {
    const values = {
      user: {
        name: 'John',
        age: 30,
      },
    };
    const transforms = {
      user: (value: typeof values.user) => ({
        profile: {
          displayName: value.name,
          userAge: value.age,
        },
        metadata: {
          createdAt: new Date().toISOString(),
        },
      }),
    };
    const result = transformKeySubmitValue(values, transforms);
    expect(result).toHaveProperty('profile');
    expect(result).toHaveProperty('metadata');
    expect((result as Record<string, unknown>).profile).toEqual({
      displayName: 'John',
      userAge: 30,
    });
    expect((result as Record<string, unknown>).metadata).toHaveProperty(
      'createdAt',
    );
  });

  it('handles transforms with special characters in keys', () => {
    const values = {
      'user-name': 'John',
      'user-age': 30,
      'user.email': 'john@example.com',
    };
    const transforms = {
      'user-name': (value: string) => ({ displayName: value }),
      'user-age': (value: number) => ({ userAge: value }),
      'user.email': (value: string) => ({ userEmail: value }),
    };
    // 包含点号的键会被当作点号路径处理
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      displayName: 'John',
      userAge: 30,
      'user.email': 'john@example.com',
    });
  });

  it('handles transforms with numeric keys', () => {
    const values = {
      '0': 'first',
      '1': 'second',
      '2': 'third',
    };
    const transforms = {
      '0': (value: string) => ({ first: value }),
      '1': (value: string) => ({ second: value }),
      '2': (value: string) => ({ third: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      first: 'first',
      second: 'second',
      third: 'third',
    });
  });

  it('handles transforms with empty strings as keys', () => {
    const values = {
      '': 'empty key value',
      name: 'John',
    };
    const transforms = {
      '': (value: string) => ({ emptyKeyValue: value }),
      name: (value: string) => ({ displayName: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      emptyKeyValue: 'empty key value',
      displayName: 'John',
    });
  });

  it('handles transforms with very deep nesting', () => {
    const values = {
      level1: {
        level2: {
          level3: {
            level4: {
              level5: {
                level6: {
                  level7: {
                    level8: {
                      level9: {
                        level10: {
                          value: 'deep value',
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    };
    const transforms = {
      'level1.level2.level3.level4.level5.level6.level7.level8.level9.level10.value':
        (value: string) => ({ deepTransformedValue: value }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      level1: {
        level2: {
          level3: {
            level4: {
              level5: {
                level6: {
                  level7: {
                    level8: {
                      level9: {
                        level10: {
                          deepTransformedValue: 'deep value',
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
  });

  it('handles transforms with array of objects containing nested arrays', () => {
    const values = {
      departments: [
        {
          name: 'Engineering',
          teams: [
            {
              name: 'Frontend',
              members: [
                {
                  name: 'Alice',
                  skills: ['React', 'TypeScript'],
                  projects: [
                    { name: 'Project A', status: 'active' },
                    { name: 'Project B', status: 'completed' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    const transforms = {
      'departments.0.teams.0.members.0.projects.0.name': (value: string) => ({
        projectName: value,
      }),
      'departments.0.teams.0.members.0.projects.1.name': (value: string) => ({
        projectName: value,
      }),
    };
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      departments: [
        {
          name: 'Engineering',
          teams: [
            {
              name: 'Frontend',
              members: [
                {
                  name: 'Alice',
                  skills: ['React', 'TypeScript'],
                  projects: [
                    { projectName: 'Project A', status: 'active' },
                    { projectName: 'Project B', status: 'completed' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
  });

  it('passes string[] namePath and root object to nested transforms', () => {
    const values = {
      user: {
        profile: { name: 'Ann' },
      },
      other: 1,
    };
    let seenNamePath: string[] | undefined;
    let seenRoot: typeof values | undefined;
    const transforms = {
      user: {
        profile: {
          name: (
            value: string,
            namePath: string[],
            allValues: typeof values,
          ) => {
            seenNamePath = namePath;
            seenRoot = allValues;
            return { displayName: value };
          },
        },
      },
    };
    transformKeySubmitValue(values, transforms);
    expect(seenNamePath).toEqual(['user', 'profile', 'name']);
    expect(seenRoot).toBeDefined();
    expect(seenRoot?.other).toBe(1);
  });

  it('handles transforms with function values in data', () => {
    const values = {
      name: 'John',
      handler: () => 'function value',
    };
    const transforms = {
      name: (value: string) => ({ displayName: value }),
    };
    // 函数值会被 cloneDeep 保留，或者 transformKeySubmitValue 逻辑不再剔除它
    // 之前 JSON.stringify 会剔除函数，现在 cloneDeep 会保留
    expect(transformKeySubmitValue(values, transforms)).toEqual({
      displayName: 'John',
      handler: expect.any(Function),
    });
  });

  it('skips transforms for nil values when transformNil is false (#9802)', () => {
    const created = vi.fn((value: string[]) => ({
      createdFrom: value[0],
    }));
    const updated = vi.fn((value: string) => ({ updatedAt: value }));
    const values = {
      keyword: 'test',
      created: undefined,
      range: { updated: null },
    };
    const transforms = { created, 'range.updated': updated };

    expect(transformKeySubmitValue(values, transforms, false, false)).toEqual({
      keyword: 'test',
      created: undefined,
      range: { updated: null },
    });
    expect(created).not.toHaveBeenCalled();
    expect(updated).not.toHaveBeenCalled();

    // Values that are set are still transformed
    expect(
      transformKeySubmitValue(
        { keyword: 'test', created: ['2026-11-01', '2026-11-02'] },
        { created },
        false,
        false,
      ),
    ).toEqual({ keyword: 'test', createdFrom: '2026-11-01' });
  });

  it('skips transforms for nil values inside lists when transformNil is false (#9802)', () => {
    const name = vi.fn((value: string) => value.toUpperCase());
    const values = { users: [{ name: null, age: 1 }, { name: 'ann' }] };

    expect(
      transformKeySubmitValue(values, { users: { name } }, false, false),
    ).toEqual({ users: [{ name: null, age: 1 }, { name: 'ANN' }] });
    expect(name).toHaveBeenCalledTimes(1);
    expect(name).toHaveBeenCalledWith('ann', ['users', '1', 'name'], values);
  });

  it('skips transforms for nil values inside nested objects when transformNil is false (#9802)', () => {
    const updated = vi.fn((value: string) => value.toUpperCase());
    const keyword = vi.fn((value: string) => value.toUpperCase());
    const values = { range: { updated: null, keyword: 'test' } };

    expect(
      transformKeySubmitValue(
        values,
        { range: { updated, keyword } },
        false,
        false,
      ),
    ).toEqual({ range: { updated: null, keyword: 'TEST' } });
    expect(updated).not.toHaveBeenCalled();
    expect(keyword).toHaveBeenCalledTimes(1);
    expect(keyword).toHaveBeenCalledWith('test', ['range', 'keyword'], values);
  });

  it('does not apply a transform to nested fields with the same name', () => {
    const values = {
      name: 'root',
      user: { name: 'inner' },
      members: [{ name: 'a' }, { name: 'b' }],
    };

    expect(
      transformKeySubmitValue(values, {
        name: (value: string) => ({ userName: value }),
      }),
    ).toEqual({
      userName: 'root',
      user: { name: 'inner' },
      members: [{ name: 'a' }, { name: 'b' }],
    });

    expect(
      transformKeySubmitValue(
        { user: { name: 'a', address: { name: 'b' }, tags: [{ name: 'c' }] } },
        { user: { name: (value: string) => value.toUpperCase() } },
      ),
    ).toEqual({
      user: { name: 'A', address: { name: 'b' }, tags: [{ name: 'c' }] },
    });
  });

  it('keeps dates returned by transforms on their fields', () => {
    const result = transformKeySubmitValue(
      { start: 0, period: { end: 1 } },
      {
        start: (value: number) => new Date(value),
        'period.end': (value: number) => dayjs(value),
      },
    );

    expect(result).toStrictEqual({
      start: new Date(0),
      period: { end: dayjs(1) },
    });
  });

  it('keeps dates and class instances when another field has a transform', () => {
    class Money {
      constructor(public cents: number) {}
    }
    const values = {
      name: 'John',
      date: new Date(0),
      day: dayjs(0),
      range: [dayjs(0), dayjs(1)],
      nested: { date: new Date(1) },
      price: new Money(100),
    };

    const { name: _, ...untouched } = values;

    const { title, ...rest } = transformKeySubmitValue<Record<string, unknown>>(
      values,
      { name: (value: string) => ({ title: value }) },
    );

    expect(title).toBe('John');
    expect(rest).toStrictEqual(untouched);
  });

  it('transforms items that have a field named constructor', () => {
    const { users } = transformKeySubmitValue<{ users: unknown[] }>(
      {
        users: [
          { constructor: null, name: 'ann' },
          { constructor: 'x', name: 'bob' },
        ],
      },
      { users: { name: (value: string) => value.toUpperCase() } },
      false,
    );

    expect(users).toStrictEqual([
      { constructor: null, name: 'ANN' },
      { constructor: 'x', name: 'BOB' },
    ]);
  });

  it('transforms direct indexed array items and nested arrays while skipping nil/sparse slots properly', () => {
    const fn0 = vi.fn((value: unknown) => `${String(value)}_0`);
    const fn1 = vi.fn((value: unknown) => ({ wrapped: value }));

    // Sparse array (e.g. from set({}, ['dates', 1], '2024-02-20')) skips index 0
    const sparseDates: unknown[] = [];
    sparseDates[1] = '2024-02-20';
    const sparseResult = transformKeySubmitValue<{ dates: unknown[] }>(
      { dates: sparseDates },
      { dates: [fn0, fn1] },
      true,
    );
    expect(fn0).not.toHaveBeenCalled();
    expect(fn1).toHaveBeenCalledWith(
      '2024-02-20',
      ['dates', '1'],
      expect.any(Object),
    );
    expect(sparseResult.dates[1]).toEqual({ wrapped: '2024-02-20' });

    // Null element respects omitNil and transformNil
    fn0.mockClear();
    expect(
      transformKeySubmitValue(
        { dates: [null, '2024-02-20'] },
        { dates: [fn0, fn1] },
        true,
        true,
      ),
    ).toEqual({ dates: [undefined, { wrapped: '2024-02-20' }] });
    expect(fn0).not.toHaveBeenCalled();

    expect(
      transformKeySubmitValue(
        { dates: [null, '2024-02-20'] },
        { dates: [fn0, fn1] },
        false,
        false,
      ),
    ).toEqual({ dates: [null, { wrapped: '2024-02-20' }] });
    expect(fn0).not.toHaveBeenCalled();

    expect(
      transformKeySubmitValue(
        { dates: [null, '2024-02-20'] },
        { dates: [fn0, fn1] },
        false,
        true,
      ),
    ).toEqual({ dates: ['null_0', { wrapped: '2024-02-20' }] });
    expect(fn0).toHaveBeenCalledTimes(1);

    // Nested 2D arrays of objects and primitives
    expect(
      transformKeySubmitValue(
        {
          matrix: [[{ date: '2024-01-15', tag: '' }]],
          grid: [['a']],
        },
        {
          matrix: [
            [
              {
                date: (v: string) => `${v}_T`,
                tag: (v: string) => ({ tag: v || 'EMPTY' }),
              },
            ],
          ],
          grid: [[(v: string) => v.toUpperCase()]],
        },
        true,
      ),
    ).toEqual({
      matrix: [[{ date: '2024-01-15_T', tag: 'EMPTY' }]],
      grid: [['A']],
    });

    // Indexed array transform at index 0 does not leak onto index 1 when index 1 has key '0'
    const upper = (v: string) => v.toUpperCase();
    expect(
      transformKeySubmitValue(
        {
          items: [{ a: 'one' }, { '0': { a: 'two' } }],
        },
        {
          items: [{ a: upper }],
        },
        true,
      ),
    ).toEqual({
      items: [{ a: 'ONE' }, { '0': { a: 'two' } }],
    });

    // Object-shaped indexed transform maps also isolate unconfigured indices
    // while preserving shared field-level configs like { users: { name: fn } }
    expect(
      transformKeySubmitValue(
        {
          matrix: [['one', { '0': 'two' }]],
          items: [{ a: 'one' }, { '0': { a: 'two' } }],
          users: [{ name: 'alice' }, { name: 'bob' }],
        },
        {
          matrix: { 0: { 0: upper } },
          items: { 0: { a: upper } },
          users: { name: upper },
        },
        true,
      ),
    ).toEqual({
      matrix: [['ONE', { '0': 'two' }]],
      items: [{ a: 'ONE' }, { '0': { a: 'two' } }],
      users: [{ name: 'ALICE' }, { name: 'BOB' }],
    });

    // Shared field-level config containing numeric field key '0' transforms fields on
    // plain object rows without applying '0' to non-object items (primitives, nested
    // arrays, Maps), while pure indexed configs still transform row objects and non-object items
    const customMap = new Map([['k', 1]]);
    expect(
      transformKeySubmitValue(
        {
          sharedNumericField: [
            { '0': 'one', name: 'alice' },
            { '0': 'two', name: 'bob' },
          ],
          sharedNestedNumericField: [
            { '0': { label: 'one' }, name: 'alice' },
            { '0': { label: 'two' }, name: 'bob' },
          ],
          mixedNonObjects: [['nested'], 'raw', customMap],
          indexedPrimitives: ['raw', ['nested']],
          indexedArrayItem: [['a', 'b'], 'raw'],
          pureIndexedRow: [{ name: 'alice' }, { name: 'bob' }],
        },
        {
          sharedNumericField: { '0': upper, name: upper },
          sharedNestedNumericField: {
            '0': { label: upper },
            name: upper,
          },
          mixedNonObjects: {
            '0': upper,
            name: upper,
          },
          indexedPrimitives: {
            0: upper,
          },
          indexedArrayItem: {
            0: (arr: string[]) => arr.join('-'),
          },
          pureIndexedRow: {
            0: (row: { name: string }) => ({ ...row, tagged: true }),
          },
        },
        true,
      ),
    ).toEqual({
      sharedNumericField: [
        { '0': 'ONE', name: 'ALICE' },
        { '0': 'TWO', name: 'BOB' },
      ],
      sharedNestedNumericField: [
        { '0': { label: 'ONE' }, name: 'ALICE' },
        { '0': { label: 'TWO' }, name: 'BOB' },
      ],
      mixedNonObjects: [['nested'], 'raw', customMap],
      indexedPrimitives: ['RAW', ['nested']],
      indexedArrayItem: ['a-b', 'raw'],
      pureIndexedRow: [{ name: 'alice', tagged: true }, { name: 'bob' }],
    });

    // Disabled/inactive entries (undefined, null, empty nested objects, cyclic empty
    // containers) must not demote an indexed transform map into a shared field config
    const cyclicEmpty: DataFormatMapType = {};
    cyclicEmpty.self = cyclicEmpty;

    expect(
      transformKeySubmitValue(
        {
          usersWithUndefined: [{ name: 'ann' }, { name: 'bob' }],
          usersWithNull: [{ name: 'ann' }, { name: 'bob' }],
          usersWithEmptyObj: [{ name: 'ann' }, { name: 'bob' }],
          usersWithCyclicEmpty: [{ name: 'ann' }, { name: 'bob' }],
          unconfiguredNestedArray: [['a', null]],
          title: 'hi',
        },
        {
          usersWithUndefined: {
            0: { name: upper },
            disabled: undefined,
          },
          usersWithNull: {
            0: { name: upper },
            disabled: null,
          },
          usersWithEmptyObj: {
            0: { name: upper },
            disabled: {},
            nestedEmpty: { a: undefined, b: null },
          },
          usersWithCyclicEmpty: {
            0: { name: upper },
            disabled: cyclicEmpty,
          },
          title: upper,
        },
        true,
      ),
    ).toEqual({
      usersWithUndefined: [{ name: 'ANN' }, { name: 'bob' }],
      usersWithNull: [{ name: 'ANN' }, { name: 'bob' }],
      usersWithEmptyObj: [{ name: 'ANN' }, { name: 'bob' }],
      usersWithCyclicEmpty: [{ name: 'ANN' }, { name: 'bob' }],
      unconfiguredNestedArray: [['a', null]],
      title: 'HI',
    });

    // Mixed shared + per-index object override preserves baseline per-index priority
    // when the row does not own a matching numeric field, while pure numeric field configs
    // on object rows (full or partial row match) transform field '0' instead of the whole row
    expect(
      transformKeySubmitValue(
        {
          mixedIndexOverride: [{ name: 'ann' }, { name: 'bob' }],
          mixedEmptyObjectOverride: [{ name: 'ann' }, { name: 'bob' }],
          mixedDisabledObjectOverride: [{ name: 'ann' }, { name: 'bob' }],
          mixedNullIndexFallback: [{ name: 'ann' }, { name: 'bob' }],
          mixedUndefinedIndexFallback: [{ name: 'ann' }, { name: 'bob' }],
          pureNumericFieldAllRows: [{ '0': 'one' }, { '0': 'two' }],
          pureNumericFieldPartialRows: [{ '0': 'one' }, { name: 'bob' }],
          pureNumericFieldMixedArray: [{ '0': 'one' }, 'raw'],
          pureIndexedRowMixedArray: [{ name: 'alice' }, 'raw'],
          nilHeadMixedArray: [null, 'raw'],
          pureNumericNestedFieldAllRows: [
            { '0': { a: 'one' } },
            { '0': { a: 'two' } },
          ],
          inactiveOnlyConfig: [{ name: 'keep' }],
          nilOnlyIndexed: [null],
        },
        {
          mixedIndexOverride: {
            0: { name: (value: string) => `SPECIAL:${value}` },
            name: upper,
          },
          mixedEmptyObjectOverride: {
            0: {},
            name: upper,
          },
          mixedDisabledObjectOverride: {
            0: { name: undefined },
            name: upper,
          },
          mixedNullIndexFallback: {
            0: null,
            name: upper,
          },
          mixedUndefinedIndexFallback: {
            0: undefined,
            name: upper,
          },
          pureNumericFieldAllRows: {
            '0': upper,
          },
          pureNumericFieldPartialRows: {
            '0': upper,
          },
          pureNumericFieldMixedArray: {
            '0': upper,
          },
          pureIndexedRowMixedArray: {
            0: (row: { name: string }) => ({ ...row, tagged: true }),
          },
          nilHeadMixedArray: {
            0: (value: unknown) => `${String(value)}_0`,
          },
          pureNumericNestedFieldAllRows: {
            '0': { a: upper },
          },
          inactiveOnlyConfig: {
            0: undefined,
          },
          nilOnlyIndexed: {
            0: (value: unknown) => `${String(value)}_0`,
          },
        },
        false,
        true,
      ),
    ).toEqual({
      mixedIndexOverride: [{ name: 'SPECIAL:ann' }, { name: 'BOB' }],
      mixedEmptyObjectOverride: [{ name: 'ann' }, { name: 'BOB' }],
      mixedDisabledObjectOverride: [{ name: 'ann' }, { name: 'BOB' }],
      mixedNullIndexFallback: [{ name: 'ANN' }, { name: 'BOB' }],
      mixedUndefinedIndexFallback: [{ name: 'ANN' }, { name: 'BOB' }],
      pureNumericFieldAllRows: [{ '0': 'ONE' }, { '0': 'TWO' }],
      pureNumericFieldPartialRows: [{ '0': 'ONE' }, { name: 'bob' }],
      pureNumericFieldMixedArray: [{ '0': 'ONE' }, 'raw'],
      pureIndexedRowMixedArray: [{ name: 'alice', tagged: true }, 'raw'],
      nilHeadMixedArray: ['null_0', 'raw'],
      pureNumericNestedFieldAllRows: [
        { '0': { a: 'ONE' } },
        { '0': { a: 'TWO' } },
      ],
      inactiveOnlyConfig: [{ name: 'keep' }],
      nilOnlyIndexed: ['null_0'],
    });
  });
});
