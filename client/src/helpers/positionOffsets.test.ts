import { describe, expect, it } from "vitest";
import { getOrientationOffsets, migrateLandscapeOffsets } from "./positionOffsets";

describe("orientation calibration", () => {
    const portrait = { cardPositionX: 1.5, cardPositionY: -2, cardBackPositionX: 3, cardBackPositionY: -4 };

    it("copies a legacy calibration to both orientations without changing the input", () => {
        const migrated = migrateLandscapeOffsets(portrait);
        expect(migrated).toEqual({
            ...portrait, landscapeCardPositionX: 1.5, landscapeCardPositionY: -2,
            landscapeCardBackPositionX: 3, landscapeCardBackPositionY: -4,
        });
        expect(portrait).not.toHaveProperty("landscapeCardPositionX");
        expect(getOrientationOffsets({ ...migrated, pageWidth: 11, pageHeight: 8.5 })).toEqual(portrait);
    });

    it("does not replace explicitly saved zero or negative landscape offsets", () => {
        const saved = {
            ...portrait, landscapeCardPositionX: 0, landscapeCardPositionY: -1,
            landscapeCardBackPositionX: -2, landscapeCardBackPositionY: 0,
        };
        expect(migrateLandscapeOffsets(saved)).toEqual(saved);
        expect(getOrientationOffsets({ ...saved, pageWidth: 297, pageHeight: 210 })).toEqual({
            cardPositionX: 0, cardPositionY: -1, cardBackPositionX: -2, cardBackPositionY: 0,
        });
    });
});
