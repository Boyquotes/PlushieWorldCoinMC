// Rapier's package names a CommonJS file as its entry but says it is an ES module, so Node cannot load it.
// Vite takes the ES file beside it; here Node is told to do the same.
import { registerHooks } from 'node:module';

const RAPIER = '@dimforge/rapier3d-compat';

registerHooks({
  resolve: (specifier, context, nextResolve) =>
    nextResolve(specifier === RAPIER ? `${RAPIER}/rapier.es.js` : specifier, context),
});
