/// <reference path="../node_modules/pxt-core/built/pxtcompiler.d.ts"/>

namespace ts.pxtc.extension {
    pxtc.compilerHooks.postBinary = (program: ts.Program, opts: CompileOptions, res: CompileResult) => {
        if (!opts.target.isNative)
            return
        if (res.outfiles["mbdal-binary.hex"])
            res.outfiles["mbdal-binary.hex"] = replaceMini12Bootloader(res.outfiles["mbdal-binary.hex"])
        const mbdal = res.outfiles["mbdal-binary.hex"]
        const mbcodal = res.outfiles["mbcodal-binary.hex"]
        if (!mbdal || !mbcodal)
            return

        let outp = ""

        wrapHex(mbdal, 0x00, [0x99, 0x00, 0xc0, 0xde])
        wrapHex(mbcodal, 0x0D, [0x99, 0x03, 0xc0, 0xde], true)

        outp += ":00000001FF\n"

        res.outfiles["binary.hex"] = outp

        /**
         * The compile service builds the mini 1/2 (DAL) part with the micro:bit yotta target, so
         * its hex carries the stock micro:bit bootloader: its DFU service (00001530-...) is on the
         * Web Bluetooth blocklist and its progress display is wired for the micro:bit's LEDs.
         * Swap the bootloader region for the Calliope one (DFU service e95d1530, 5x5 progress bar,
         * flash operations retried), which is what Blocks, KI-Training and MakeCode 8.2 ship.
         */
        function replaceMini12Bootloader(inpHex: string) {
            const BL_START = 0x3C000, BL_END = 0x40000
            const nl = inpHex.indexOf("\r\n") >= 0 ? "\r\n" : "\n"
            const lines = inpHex.split(/\r?\n/)
            const out: string[] = []
            let upperAddr = 0
            let found = false
            let inserted = false

            const record = (addr: number, type: number, data: number[]) =>
                ts.pxtc.hexfile.hexBytes([data.length, (addr >> 8) & 0xff, addr & 0xff, type].concat(data))
            const upper = (addr: number) => record(0, 0x04, [(addr >> 24) & 0xff, (addr >> 16) & 0xff])

            for (const line of lines) {
                if (!line) continue
                const parsed = ts.pxtc.hexfile.parseHexRecord(line)
                if (parsed.type == 0x04) {
                    upperAddr = ((parsed.data[0] << 8) | parsed.data[1]) << 16
                } else if (parsed.type == 0x02) {
                    upperAddr = ((parsed.data[0] << 8) | parsed.data[1]) << 4
                } else if (parsed.type == 0x00) {
                    const start = upperAddr + parsed.addr
                    if (start < BL_END && start + parsed.len > BL_START) {
                        // keep only the bytes outside the bootloader region
                        found = true
                        const before = parsed.data.slice(0, Math.max(0, BL_START - start))
                        const after = parsed.data.slice(Math.max(0, BL_END - start))
                        if (before.length)
                            out.push(record(parsed.addr, 0x00, before))
                        if (after.length)
                            out.push(record((parsed.addr + parsed.len - after.length) & 0xffff, 0x00, after))
                        continue
                    }
                } else if (parsed.type == 0x01 && found && !inserted) {
                    insertBootloader()
                }
                out.push(line)
            }
            // no bootloader in the input (e.g. a build without the softdevice): leave it as it is
            if (!found)
                return inpHex
            if (!inserted) {
                insertBootloader()
                out.push(":00000001FF")
            }
            return out.join(nl) + nl

            function insertBootloader() {
                inserted = true
                for (const seg of mini12Bootloader) {
                    const data = ts.pxtc.decodeBase64(seg.data)
                    let curUpper = -1
                    for (let off = 0; off < data.length; off += 16) {
                        const addr = seg.start + off
                        if ((addr & 0xffff0000) != curUpper) {
                            curUpper = addr & 0xffff0000
                            out.push(upper(addr))
                        }
                        const chunk: number[] = []
                        for (let i = off; i < Math.min(off + 16, data.length); ++i)
                            chunk.push(data.charCodeAt(i))
                        out.push(record(addr & 0xffff, 0x00, chunk))
                    }
                }
            }
        }

        function hex2str(bytes: number[]) {
            return ts.pxtc.hexfile.hexBytes([bytes.length - 3].concat(bytes)) + "\n"
        }

        function paddingString(len: number) {
            let r = ""
            const len0 = len
            while (len >= 44) {
                r += hex2str([0x00, 0x00, 0x0C,
                    0x42, 0x42, 0x42, 0x42,
                    0x42, 0x42, 0x42, 0x42,
                    0x42, 0x42, 0x42, 0x42,
                    0x42, 0x42, 0x42, 0x42])
                len -= 44
            }
            if (len >= 12) {
                const numBytes = (len - 11) >> 1
                const bytes = [0x00, 0x00, 0x0C]
                for (let i = 0; i < numBytes; ++i) bytes.push(0x42)
                const add = hex2str(bytes)
                r += add
                len -= add.length
            }
            while (len--)
                r += "\n"

            U.assert(r.length == len0)

            return r
        }

        function addBlock(blk: string) {
            const leftoff = blk.length & 511
            outp += blk + paddingString(512 - leftoff)
        }

        function wrapHex(inpHex: string, dataType: number, deviceType: number[], keepSrc = false) {
            let blk =
                hex2str([0x00, 0x00, 0x04, 0x00, 0x00])
                + hex2str([0x00, 0x00, 0x0A].concat(deviceType))
            let upperAddr = 0
            const lines = inpHex.split(/\r?\n/)
            for (let i = 0; i < lines.length; ++i) {
                const line = lines[i]
                if (!line)
                    continue
                const parsed = ts.pxtc.hexfile.parseHexRecord(line)

                switch (parsed.type) {
                    case 0x00:
                        const parsed2 = parsed.len <= 16 && lines[i + 1] ?
                            ts.pxtc.hexfile.parseHexRecord(lines[i + 1])
                            : null
                        // if this and next line can fit in 32 bytes, concat them
                        if (parsed2 && parsed2.type == 0x00 &&
                            parsed2.addr == parsed.addr + parsed.len &&
                            parsed.len + parsed2.len <= 32) {
                            parsed.data = parsed.data.concat(parsed2.data)
                            parsed.len += parsed2.len
                            i++
                        }
                        addData([parsed.addr >> 8, parsed.addr & 0xff, dataType]
                            .concat(parsed.data))
                        break

                    case 0x01:
                        flush()
                        if (keepSrc) break
                        else return

                    case 0x04:
                        const newUpper = ((parsed.data[0] << 8) | parsed.data[1]) << 16
                        if (upperAddr != newUpper) {
                            upperAddr = newUpper
                            addData([0, 0, 0x04, parsed.data[0], parsed.data[1]])
                        }
                        break

                    case 0x03:
                    case 0x05:
                        // ignore
                        break

                    case 0x0E:
                        // src record
                        addData([parsed.addr >> 8, parsed.addr & 0xff, 0x0E]
                            .concat(parsed.data))
                        break

                    default:
                        U.oops(`unknown hex record type: ${line}`)
                        break
                }
            }
            flush()

            function addData(bytes: number[]) {
                const newData = hex2str(bytes)
                blk += newData
            }

            function flush() {
                if (blk)
                    addBlock(blk)
                blk = ""
            }
        }
    }
}
