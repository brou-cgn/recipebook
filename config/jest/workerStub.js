// Vite macht aus `import X from './datei.js?worker'` einen Web Worker; jsdom kennt keinen. Der Aufrufer rechnet dann
// in der Seite (src/utils/ablauf/rechner.js).
module.exports = class {
  constructor() {
    throw new Error('Web Worker gibt es in Jest nicht');
  }
};
