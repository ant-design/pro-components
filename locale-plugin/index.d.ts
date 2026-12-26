import type { intlMap } from '../es/provider/intlRegistry';

type Locale = keyof typeof intlMap;

export declare function proComponentsLocales(options: {
  locale: false | Locale | readonly Locale[];
}): {
  name: string;
  enforce: 'pre';
  config(): {
    optimizeDeps: { exclude: string[] };
    ssr: { noExternal: string[] };
  };
  load(id: string): string | null;
};
