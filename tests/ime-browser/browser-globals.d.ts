import type JQuery from 'jquery';
import '../../tabbypad/js/drive-types.d.ts';
import '../../js/storage.d.ts';

declare global {
  interface Window {
    jQuery: typeof JQuery;
    qrShown: Promise<void>;
    qrHidden: Promise<void>;
    _origExecCommand: Document['execCommand'];
  }
}
