import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function resolve(specifier, context, nextResolve) {
  if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    !path.extname(specifier) &&
    context.parentURL?.startsWith('file:///')
  ) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const candidateJs = path.resolve(parentDir, `${specifier}.js`);
    if (fs.existsSync(candidateJs)) {
      return nextResolve(pathToFileURL(candidateJs).href, context);
    }
    const candidateIndex = path.resolve(parentDir, specifier, 'index.js');
    if (fs.existsSync(candidateIndex)) {
      return nextResolve(pathToFileURL(candidateIndex).href, context);
    }
  }
  return nextResolve(specifier, context);
}
