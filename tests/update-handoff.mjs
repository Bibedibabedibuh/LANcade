import { runUpdater } from '../app/update.mjs';

// INSTALL must terminate this process while the helper is still running.
await runUpdater(process.argv[2], new Set(['--test']));
throw new Error('Expected the updater to request installation');
