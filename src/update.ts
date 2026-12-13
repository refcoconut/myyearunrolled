// After a deploy, a tab opened earlier still runs the old build. The story, the dashboard and
// the zip reader load on first use, from files whose names change with every build, and the old
// ones are gone from the server. Loading one then fails. Reloading the page picks up the new build.

const RELOADED_AT = 'unrolled.reloadedForUpdate';
const NOTICE = 'unrolled.updateNotice';

/** Whether an error is a part of the site that failed to load (Chrome, Firefox and Safari wording). */
export function isStaleBuildError(e: unknown): boolean {
  const msg = String((e as Error | undefined)?.message ?? e ?? '');
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(msg);
}

/**
 * Reloads the page to get the new build, and leaves a note for after the reload. Returns false,
 * without reloading, if it already reloaded in the last minute, so a real outage never loops.
 */
export function reloadForUpdate(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_AT) || 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    sessionStorage.setItem(NOTICE, '1');
  } catch {
    return false;
  }
  location.reload();
  return true;
}

/** True once after such a reload, so the page can say why the archive needs choosing again. */
export function takeUpdateNotice(): boolean {
  try {
    if (sessionStorage.getItem(NOTICE) !== '1') return false;
    sessionStorage.removeItem(NOTICE);
    return true;
  } catch {
    return false;
  }
}
