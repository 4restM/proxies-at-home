import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TestCardButton } from "./TestCardButton";
import { addUploadLibraryImage } from "@/helpers/dbUtils";
import blank from "@/assets/test-cards/blank.png?inline";
import diagnostic from "@/assets/test-cards/diagnostic.png?inline";
import bleed from "@/assets/test-cards/diagnostic-bleed.png?inline";

const processCards = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useCardImport", () => ({ useCardImport: () => ({ processCards }) }));
vi.mock("@/helpers/dbUtils", () => ({ addUploadLibraryImage: vi.fn() }));

describe("Add Test Card", () => {
    it.each([
        ["Blank", blank, false],
        ["Diagnostic", diagnostic, false],
        ["Diagnostic with bleed", bleed, true],
    ] as const)("adds %s as a local front", async (name, url, hasBuiltInBleed) => {
        const blob = new Blob(["front"], { type: "image/png" });
        vi.mocked(fetch).mockResolvedValueOnce(new Response(blob));
        vi.mocked(addUploadLibraryImage).mockResolvedValueOnce("image-id");
        render(<TestCardButton />);
        fireEvent.click(screen.getByLabelText("Select mode"));
        fireEvent.click(screen.getByText(name, { selector: "button" }));
        fireEvent.click(screen.getByText("Add Test Card"));
        await waitFor(() => expect(processCards).toHaveBeenCalledWith([
            expect.objectContaining({ name, quantity: 1, localImageId: "image-id", preloadedData: { hasBuiltInBleed } }),
        ]));
        expect(fetch).toHaveBeenLastCalledWith(url);
        expect(addUploadLibraryImage).toHaveBeenLastCalledWith(
            expect.anything(), hasBuiltInBleed ? "-mpc" : "-std", name, hasBuiltInBleed
        );
    });
});
