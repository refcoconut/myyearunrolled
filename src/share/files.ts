// Saving and handing over an image: download, the device's share sheet, the clipboard.
// Small, and kept out of renderCard so the landing page can use it without loading the cards.

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Whether the device's share sheet can take this file (most phones, Safari, Chrome on Windows). */
export function canShareFile(file: File): boolean {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try {
    return typeof nav.share === 'function' && !!nav.canShare?.({ files: [file] });
  } catch {
    return false;
  }
}

/** Whether images can be put on the clipboard here. */
export function canCopyImage(): boolean {
  return typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function';
}

/** Puts a PNG on the clipboard. Call it straight from a click: browsers allow it only then. */
export function copyImage(blob: Blob): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

/** A phone or tablet: a touch screen with no mouse. */
export function isTouchDevice(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
}
