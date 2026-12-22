import type { HostState, LifecycleSource } from './LifecycleTypes';

export function createBrowserLifecycleSource(
  hostWindow: Window,
  hostDocument: Document,
): LifecycleSource {
  let state: HostState = {
    focused: hostDocument.hasFocus(),
    visible: !hostDocument.hidden,
    pagePresent: true,
  };

  return {
    read: () => ({ ...state }),
    subscribe(listener) {
      function update(patch: Partial<HostState>): void {
        state = { ...state, ...patch };
        listener({ ...state });
      }

      const onBlur = () => update({ focused: false });
      const onFocus = () => update({ focused: true });
      const onVisibility = () => update({ visible: !hostDocument.hidden });
      const onPageHide = () => update({ pagePresent: false });
      const onPageShow = () =>
        update({
          pagePresent: true,
          visible: !hostDocument.hidden,
          focused: hostDocument.hasFocus(),
        });

      hostWindow.addEventListener('blur', onBlur);
      hostWindow.addEventListener('focus', onFocus);
      hostDocument.addEventListener('visibilitychange', onVisibility);
      hostWindow.addEventListener('pagehide', onPageHide);
      hostWindow.addEventListener('pageshow', onPageShow);

      return () => {
        hostWindow.removeEventListener('blur', onBlur);
        hostWindow.removeEventListener('focus', onFocus);
        hostDocument.removeEventListener('visibilitychange', onVisibility);
        hostWindow.removeEventListener('pagehide', onPageHide);
        hostWindow.removeEventListener('pageshow', onPageShow);
      };
    },
  };
}
