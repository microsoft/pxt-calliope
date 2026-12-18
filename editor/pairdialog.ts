/**
 * Adjustments to pxt-core's WebUSB pairing dialogs (shown when pressing Download):
 *  - the "1. Connect your Calliope mini to your computer" step is skipped; the flow
 *    starts at the pairing step, shown as "Pair your Calliope mini to your browser"
 *  - closing a pairing step with the X no longer falls through to a file download
 *
 * pxt-core keeps the step dialogs internal, so instead of copying the whole flow we wrap
 * pxt.commands.webUsbPairDialogAsync and filter the dialogs it opens via confirmAsync.
 */

type ConfirmAsync = (options: any) => Promise<number>;
type PairDialogAsync = (pairAsync: () => Promise<boolean>, confirmAsync: ConfirmAsync, implicitlyCalled?: boolean) => Promise<number>;

let projectView: pxt.editor.IProjectView | undefined;
// set while pairing was started by the Download button
let pairingForDownload = false;
// true when the last pairing dialog was closed with the X (no button pressed)
let lastDialogDismissed = false;

function boardName() {
    return pxt.appTarget.appTheme.boardName || lf("device");
}

function wrapConfirmAsync(confirmAsync: ConfirmAsync): ConfirmAsync {
    return (options: any) => {
        const buttons: any[] = options?.buttons;
        if (options?.header === lf("1. Connect your {0} to your computer", boardName()) && buttons?.length) {
            // skip the step: act as if "Next" was pressed
            buttons[0].onclick?.();
            return Promise.resolve(1);
        }
        if (options?.header === lf("2. Pair your {0} to your browser", boardName())) {
            // step 1 is gone, so drop the step number; strip it from the translated
            // string to keep the existing translations
            options = { ...options, header: options.header.replace(/^\s*2\s*[.)]\s*/, "") };
        }
        lastDialogDismissed = true;
        if (buttons) {
            options = {
                ...options,
                buttons: buttons.map(b => ({
                    ...b,
                    onclick: () => {
                        lastDialogDismissed = false;
                        return b.onclick?.();
                    }
                }))
            };
        }
        return confirmAsync(options);
    };
}

function wrapPairDialog(inner: PairDialogAsync): PairDialogAsync {
    if (!inner || (inner as any).__calliopeWrapped) return inner;
    const wrapped: PairDialogAsync = async (pairAsync, confirmAsync, implicitlyCalled) => {
        lastDialogDismissed = false;
        // from the Download button: behave like pxt's own download flow
        // (shows "Download as File", success button reads "Download")
        return inner(pairAsync, wrapConfirmAsync(confirmAsync), implicitlyCalled || pairingForDownload);
    };
    (wrapped as any).__calliopeWrapped = true;
    return wrapped;
}

/**
 * pxt-core assigns pxt.commands.webUsbPairDialogAsync at init and again when the app target
 * changes; a property accessor keeps every assigned implementation wrapped.
 */
function installPairDialogWrapper() {
    const cmds = pxt.commands as any;
    let current: PairDialogAsync = wrapPairDialog(cmds.webUsbPairDialogAsync);
    Object.defineProperty(cmds, "webUsbPairDialogAsync", {
        configurable: true,
        enumerable: true,
        get: () => current,
        set: (v: PairDialogAsync) => { current = wrapPairDialog(v); }
    });
}

/** Same as pxt's Download button, except closing the pairing dialog cancels the download. */
async function onDownloadButtonClick() {
    const pv = projectView as any;
    if (!pv) return;
    pxt.tickEvent("editortools.downloadbutton", undefined, { interactiveConsent: true });
    if (pv.shouldShowPairingDialogOnDownload()
        && !pxt.packetio.isConnected()
        && !pxt.packetio.isConnecting()) {
        pairingForDownload = true;
        lastDialogDismissed = false;
        try {
            await pv.pairAsync();
        } finally {
            pairingForDownload = false;
        }
        if (lastDialogDismissed && !pxt.packetio.isConnected()) {
            pxt.tickEvent("downloaddialog.cancelled");
            return;
        }
    }
    pv.compile();
}

export function install(res: pxt.editor.ExtensionResult, view: pxt.editor.IProjectView | undefined) {
    projectView = view;
    installPairDialogWrapper();
    if (view)
        res.onDownloadButtonClick = onDownloadButtonClick;
}
