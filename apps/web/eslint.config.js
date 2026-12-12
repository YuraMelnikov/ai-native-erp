import nextVitals from 'eslint-config-next/core-web-vitals';
import { baseConfig } from '../../eslint.base.js';
import { a11yRules } from '../../eslint.a11y.js';

const config = [...nextVitals, { settings: { next: { rootDir: '.' } } }, ...baseConfig, { rules: a11yRules }];

export default config;
