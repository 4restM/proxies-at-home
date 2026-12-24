import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { PDFDocument, PDFDict, PDFName, PDFRawStream } from 'pdf-lib';
import fs from 'node:fs';

const DPI = 300;
type Bounds = { x: number; y: number; width: number; height: number; pageWidth: number; pageHeight: number };

/** Inspect the pixels actually embedded in the exported PDF, not just store values. */
async function pageInkBounds(page: Page, pdf: PDFDocument, index: number): Promise<Bounds> {
    const resources = pdf.getPages()[index].node.normalizedEntries().Resources;
    const xObjects = resources.lookup(PDFName.of('XObject'), PDFDict);
    const jpeg = xObjects.keys().map(key => xObjects.lookup(key)).find(object =>
        object instanceof PDFRawStream && object.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')
    ) as PDFRawStream | undefined;
    expect(jpeg, 'PDF page should contain the rendered page image').toBeDefined();
    const bytes = Buffer.from(jpeg!.contents).toString('base64');

    return page.evaluate(async (base64) => {
        const image = await createImageBitmap(new Blob([
            Uint8Array.from(atob(base64), c => c.charCodeAt(0)),
        ], { type: 'image/jpeg' }));
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(image, 0, 0);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
        for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
                const i = (y * canvas.width + x) * 4;
                // Exclude white background and faint JPEG edge artifacts.
                if (Math.max(data[i], data[i + 1], data[i + 2]) < 100) {
                    left = Math.min(left, x); right = Math.max(right, x);
                    top = Math.min(top, y); bottom = Math.max(bottom, y);
                }
            }
        }
        image.close();
        if (right < left || bottom < top) throw new Error('No dark card pixels found in PDF page');
        return { x: left, y: top, width: right - left + 1, height: bottom - top + 1, pageWidth: canvas.width, pageHeight: canvas.height };
    }, bytes);
}

async function exportPdf(page: Page, mode: 'Fronts Only' | 'Duplex Printing' | 'Backs Only', count: number) {
    const button = page.getByRole('button', { name: /Export to PDF/ }).first();
    await button.locator('..').getByRole('button', { name: 'Select mode' }).click();
    await page.getByRole('button', { name: new RegExp('^' + mode) }).last().click();
    await expect(button).toContainText(mode);
    const download = page.waitForEvent('download', { timeout: 60000 });
    await button.click();
    const path = await (await download).path();
    expect(path).toBeTruthy();
    const pdf = await PDFDocument.load(fs.readFileSync(path!));
    expect(pdf.getPageCount()).toBe(count);
    return pdf;
}

function expectTranslation(actual: Bounds, base: Bounds, xMm: number, yMm: number) {
    const pxPerMm = DPI / 25.4;
    // Layout is 1x1 and centered; changing orientation moves the page center.
    const dx = actual.x - base.x - (actual.pageWidth - base.pageWidth) / 2;
    const dy = actual.y - base.y - (actual.pageHeight - base.pageHeight) / 2;
    // Allow two raster pixels for rounding / JPEG edges, much less than 1 mm.
    expect(Math.abs(dx - xMm * pxPerMm)).toBeLessThanOrEqual(2);
    expect(Math.abs(dy - yMm * pxPerMm)).toBeLessThanOrEqual(2);
    expect(Math.abs(actual.width - base.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(actual.height - base.height)).toBeLessThanOrEqual(2);
}

test('portrait and landscape duplex PDFs use independent front and back calibration', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Raster PDF placement regression runs in Chromium');
    test.setTimeout(240000);
    // This test only needs the local server's cardback assets, never the remote MPC catalog.
    await page.route('**/api/mpcfill/**', route => route.fulfill({ json: {} }));
    await page.goto('/');
    await expect(page.getByRole('button', { name: /Add Test Card/ })).toBeVisible();
    // Wait for the default project and cardback ingestion before importing the local test front.
    await page.waitForFunction(async () => {
        const { db } = await import('/src/db.ts');
        const { useProjectStore } = await import('/src/store/projectStore.ts');
        return Boolean(useProjectStore.getState().currentProjectId && (await db.cardbacks.get('cardback_builtin_mtg'))?.originalBlob);
    }, undefined, { timeout: 60000 });

    // Use the normal Add Test Card action (diagnostic front + default back).
    await page.getByRole('button', { name: /Add Test Card/ }).click();
    await expect(page.locator('[data-dnd-sortable-item]')).toHaveCount(1, { timeout: 30000 });
    await page.getByLabel('Page size', { exact: true }).selectOption('Letter');
    for (const label of ['Columns', 'Rows']) {
        await page.getByLabel(label, { exact: true }).fill('1');
        await page.getByLabel(label, { exact: true }).blur();
    }
    // Use actual UI controls to choose the test DPI and disable guides.
    await page.locator('#settings-panel-export select').first().selectOption(String(DPI));
    await page.getByText('Disable Cut Guides', { exact: true }).click();
    const checkbox = page.locator('#useCustomBackOffset');
    await checkbox.check();

    const setOffset = async (label: string, value: number) => {
        const input = page.getByLabel(label, { exact: true });
        await input.fill(String(value));
        await input.blur();
    };

    // Configure landscape first while portrait is active. Its values must not leak into the portrait output.
    await setOffset('Landscape Horizontal Offset', -2);
    await setOffset('Landscape Vertical Offset', 1.5);
    await setOffset('Landscape Back Horizontal', 3);
    await setOffset('Landscape Back Vertical', -2.5);

    const baseline = await exportPdf(page, 'Duplex Printing', 2);
    const baseFront = await pageInkBounds(page, baseline, 0);
    const baseBack = await pageInkBounds(page, baseline, 1);
    expect(baseFront.pageWidth).toBeLessThan(baseFront.pageHeight);

    await setOffset('Portrait Horizontal Offset', 1.5);
    await setOffset('Portrait Vertical Offset', -1);
    await setOffset('Portrait Back Horizontal', -2.5);
    await setOffset('Portrait Back Vertical', 2);
    const portrait = await exportPdf(page, 'Duplex Printing', 2);
    expectTranslation(await pageInkBounds(page, portrait, 0), baseFront, 1.5, -1);
    expectTranslation(await pageInkBounds(page, portrait, 1), baseBack, -2.5, 2);

    await page.getByRole('button', { name: 'Swap Orientation' }).click();
    const landscape = await exportPdf(page, 'Duplex Printing', 2);
    const landscapeFront = await pageInkBounds(page, landscape, 0);
    const landscapeBack = await pageInkBounds(page, landscape, 1);
    expect(landscapeFront.pageWidth).toBeGreaterThan(landscapeFront.pageHeight);
    expectTranslation(landscapeFront, baseFront, -2, 1.5);
    expectTranslation(landscapeBack, baseBack, 3, -2.5);

    // Standalone exports use exactly the same orientation profiles.
    const backsOnly = await exportPdf(page, 'Backs Only', 1);
    expectTranslation(await pageInkBounds(page, backsOnly, 0), baseBack, 3, -2.5);
    const frontsOnly = await exportPdf(page, 'Fronts Only', 1);
    expectTranslation(await pageInkBounds(page, frontsOnly, 0), baseFront, -2, 1.5);

    // Disabling separate backs reuses the active front profile, without erasing back calibration.
    await checkbox.uncheck();
    const sharedBacks = await exportPdf(page, 'Backs Only', 1);
    expectTranslation(await pageInkBounds(page, sharedBacks, 0), baseBack, -2, 1.5);
    await checkbox.check();
    await expect(page.getByLabel('Landscape Back Horizontal')).toHaveValue('3');
    await page.getByRole('button', { name: 'Swap Orientation' }).click();
    await expect(page.getByLabel('Portrait Horizontal Offset')).toHaveValue('1.5');
    await expect(page.getByLabel('Portrait Back Horizontal')).toHaveValue('-2.5');
    const portraitBacksOnly = await exportPdf(page, 'Backs Only', 1);
    expectTranslation(await pageInkBounds(page, portraitBacksOnly, 0), baseBack, -2.5, 2);

    // The debounced project save must persist both profiles across a reload.
    await page.waitForFunction(async () => {
        const { db } = await import('/src/db.ts');
        const { useProjectStore } = await import('/src/store/projectStore.ts');
        const id = useProjectStore.getState().currentProjectId;
        const project = id && await db.projects.get(id);
        const saved = project && project.settings as Record<string, unknown>;
        return saved && saved.cardPositionX === 1.5 && saved.landscapeCardPositionX === -2
            && saved.cardBackPositionY === 2 && saved.landscapeCardBackPositionY === -2.5;
    }, undefined, { timeout: 15000 });
    await page.reload();
    await expect(page.getByLabel('Portrait Horizontal Offset')).toHaveValue('1.5', { timeout: 30000 });
    await expect(page.getByLabel('Landscape Horizontal Offset')).toHaveValue('-2');
    await expect(page.getByLabel('Portrait Back Vertical')).toHaveValue('2');
    await expect(page.getByLabel('Landscape Back Vertical')).toHaveValue('-2.5');
});
