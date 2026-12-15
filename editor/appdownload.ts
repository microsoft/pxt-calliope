/**
 * Download inside the Calliope mini iOS app: start the download right away.
 *
 * In mobile Safari / WKWebView pxt-core never downloads directly. Because the compile
 * finishes outside the user's tap, it shows a "Download ready..." dialog whose
 * "Download" button carries the hex as a data URI. The app already handles that link,
 * so in app mode we follow the same link ourselves and skip the dialog.
 *
 * App mode is recognised by a URL parameter (APP_PARAM) and remembered for the session,
 * so it survives in-editor navigation that rewrites the URL.
 */

const APP_PARAM = /[?&#]app=ios\b/i;
const SESSION_KEY = "calliope:iosApp";

export function isIOSApp(): boolean {
    if (typeof window === "undefined") return false;
    if (APP_PARAM.test(window.location.href)) {
        try { sessionStorage.setItem(SESSION_KEY, "1"); } catch (e) { }
        return true;
    }
    try { return sessionStorage.getItem(SESSION_KEY) === "1"; } catch (e) { return false; }
}

function fileName(resp: pxtc.CompileResult) {
    const ext = pxt.outputName().replace(/[^.]*/, ""); // ".hex"
    const base = resp.downloadFileBaseName
        || `${pxt.appTarget.nickname || pxt.appTarget.id}-${lf("Untitled")}`;
    return base + ext;
}

function downloadNowAsync(resp: pxtc.CompileResult): Promise<void> {
    if (!resp.success) return Promise.resolve();
    const out = resp.outfiles[pxt.outputName()];
    if (!out) return Promise.resolve();
    // same URI as the dialog's "Download" button
    const b64 = pxt.isOutputText() ? ts.pxtc.encodeBase64(out) : out;
    const uri = pxt.BrowserUtils.toDownloadDataUri(b64, pxt.appTarget.compile.hexMimeType);
    const link = document.createElement("a");
    link.href = uri;
    link.download = fileName(resp);
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    pxt.tickEvent("calliope.iosapp.download");
    return Promise.resolve();
}

export function install(res: pxt.editor.ExtensionResult) {
    if (!isIOSApp()) return;
    res.deployAsync = downloadNowAsync;
    res.saveOnlyAsync = downloadNowAsync;
}
