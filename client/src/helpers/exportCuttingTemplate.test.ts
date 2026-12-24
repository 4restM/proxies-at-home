import { describe, expect, it, vi } from "vitest";
import { PDFPage } from "pdf-lib";
import { generateCuttingTemplatePDFBlob, settingsToCuttingTemplate } from "./exportCuttingTemplate";

describe("alignment test template PDF", () => {
    it.each([
        [210, 297, 1.5, -1, -2.5, 2],
        [297, 210, -2, 1.5, 3, -2.5],
    ])("uses the separate back calibration on %sx%s mm pages", async (w, h, frontX, frontY, backX, backY) => {
        const settings = settingsToCuttingTemplate(w, h, "mm", 1, 1, false, 0, "mm", 0, frontX, frontY, h >= w);
        const spy = vi.spyOn(PDFPage.prototype, "drawLine");
        try {
            await generateCuttingTemplatePDFBlob({
                ...settings, backPositionOffsetXMm: backX, backPositionOffsetYMm: backY,
                includeCutGuides: false,
            });
            const pages = [...new Set(spy.mock.contexts)];
            expect(pages).toHaveLength(2);
            const front = spy.mock.calls[spy.mock.contexts.indexOf(pages[0])][0].start;
            const back = spy.mock.calls[spy.mock.contexts.indexOf(pages[1])][0].start;
            expect(back.x - front.x).toBeCloseTo((backX - frontX) * 2.83465, 4);
            expect(back.y - front.y).toBeCloseTo((frontY - backY) * 2.83465, 4);
        } finally {
            spy.mockRestore();
        }
    });

    it("leaves the back at the front calibration when no separate back is supplied", async () => {
        const settings = settingsToCuttingTemplate(210, 297, "mm", 1, 1, false, 0, "mm", 0, 2, -3, true);
        const spy = vi.spyOn(PDFPage.prototype, "drawLine");
        try {
            await generateCuttingTemplatePDFBlob({ ...settings, includeCutGuides: false });
            const pages = [...new Set(spy.mock.contexts)];
            const front = spy.mock.calls[spy.mock.contexts.indexOf(pages[0])][0].start;
            const back = spy.mock.calls[spy.mock.contexts.indexOf(pages[1])][0].start;
            expect(back).toEqual(front);
        } finally {
            spy.mockRestore();
        }
    });
});
