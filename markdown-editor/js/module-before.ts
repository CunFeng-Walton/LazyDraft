interface Window { module?: object }
declare var module: object | undefined;
if (typeof module === 'object') { window.module = module; module = undefined; }
