import nextVitals from 'eslint-config-next/core-web-vitals';
import { baseConfig } from '../../eslint.base.js';

const config = [...nextVitals, { settings: { next: { rootDir: '.' } } }, ...baseConfig];

export default config;
