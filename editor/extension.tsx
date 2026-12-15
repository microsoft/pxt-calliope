/// <reference path="../node_modules/pxt-core/localtypings/pxtarget.d.ts" />
/// <reference path="../node_modules/pxt-core/built/pxtcompiler.d.ts" />
/// <reference path="../node_modules/pxt-core/built/pxtlib.d.ts" />
/// <reference path="../node_modules/pxt-core/localtypings/pxteditor.d.ts" />
/// <reference path="dapjs.d.ts" />
import * as dialogs from "./dialogs";
import * as flash from "./flash";
import * as hostLink from "./hostLink";
import * as patch from "./patch";
import * as pairDialog from "./pairdialog";
import * as appDownload from "./appdownload";

pxt.editor.initExtensionsAsync = function (opts: pxt.editor.ExtensionOptions): Promise<pxt.editor.ExtensionResult> {
    pxt.debug('loading calliope mini target extensions...')

    const manyAny = Math as any;
    if (!manyAny.imul)
        manyAny.imul = function (a: number, b: number): number {
            const ah = (a >>> 16) & 0xffff;
            const al = a & 0xffff;
            const bh = (b >>> 16) & 0xffff;
            const bl = b & 0xffff;
            // the shift by 0 fixes the sign on the high part
            // the final |0 converts the unsigned value into a signed value
            return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0) | 0);
        };

    const res: pxt.editor.ExtensionResult = {
        hexFileImporters: []
    };

    pxt.usb.setFilters([{
        vendorId: 0x0D28,
        productId: 0x0204,
        classCode: 0xff,
        subclassCode: 0x03 // the ctrl pipe endpoint
    }, {
        vendorId: 0x0D28,
        productId: 0x0204,
        classCode: 0xff,
        subclassCode: 0x00 // the custom CMSIS2 endpoint
    }, {
        vendorId: 0x1366, // SEGGER J-Link OB (Calliope mini v2)
        productId: 0x1025
    }])

    // Let the packetio wrapper re-run the simulator, so the simulated board can follow
    // the Calliope mini revision that is actually connected over WebUSB.
    if (opts.projectView)
        flash.setProjectView(opts.projectView);

    allowErrorListTextSelection();

    res.mkPacketIOWrapper = flash.mkPacketIOWrapper;
    pairDialog.install(res, opts.projectView); // download: skip "connect" step, X cancels
    appDownload.install(res); // iOS app (?app=ios): download without the "Download ready" dialog
    hostLink.install(res); // embedded in Calliope Campus: show the host's connection
    res.blocklyPatch = patch.patchBlocks;
    res.showProgramTooLargeErrorAsync = dialogs.showProgramTooLargeErrorAsync;
    return Promise.resolve<pxt.editor.ExtensionResult>(res);
}

// Error list entries are buttons that jump to the error on click. The text is made
// selectable in theme/style.less; this keeps a click that ends a text selection
// (drag or double-click) from also jumping away and dropping the selection.
function allowErrorListTextSelection() {
    if (typeof document === "undefined") return;
    document.addEventListener("click", (ev: MouseEvent) => {
        const target = ev.target as Element;
        if (!target?.closest?.(".errorList .errorListInner")) return;
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.toString().trim()) {
            ev.stopPropagation();
            ev.preventDefault();
        }
    }, true);
}
