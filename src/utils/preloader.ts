type PreloaderApi = {
  setProgress: (pct: number) => void;
  complete: () => void;
};

type PreloaderWindow = Window & {
  __BV_PRELOADER?: PreloaderApi;
};

export function setPreloaderProgress(pct: number): void {
  if (typeof window === 'undefined') return;
  (window as PreloaderWindow).__BV_PRELOADER?.setProgress(pct);
}

export function completePreloader(): void {
  if (typeof window === 'undefined') return;
  (window as PreloaderWindow).__BV_PRELOADER?.complete();
}
