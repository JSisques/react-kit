import react from '@jsisques/eslint-config/react';

// No `ddd()` here: the kit is organized by module, not by DDD layer.
export default [{ ignores: ['dist/', 'coverage/'] }, ...react()];
