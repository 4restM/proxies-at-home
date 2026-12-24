/** Calibration values are expressed in millimetres, independent of paper units. */
export interface PositionOffsetSettings {
    pageWidth: number;
    pageHeight: number;
    // Existing fields remain the portrait values for compatibility with saved projects.
    cardPositionX: number;
    cardPositionY: number;
    cardBackPositionX: number;
    cardBackPositionY: number;
    landscapeCardPositionX?: number;
    landscapeCardPositionY?: number;
    landscapeCardBackPositionX?: number;
    landscapeCardBackPositionY?: number;
}

export function getPageOrientation(width: number, height: number): 'portrait' | 'landscape' {
    // Actual dimensions matter: a custom page may have a stale orientation flag.
    // A square page uses the portrait calibration.
    return width > height ? 'landscape' : 'portrait';
}

export function getOrientationOffsets(settings: PositionOffsetSettings) {
    const landscape = getPageOrientation(settings.pageWidth, settings.pageHeight) === 'landscape';
    return {
        cardPositionX: landscape ? settings.landscapeCardPositionX ?? settings.cardPositionX : settings.cardPositionX,
        cardPositionY: landscape ? settings.landscapeCardPositionY ?? settings.cardPositionY : settings.cardPositionY,
        cardBackPositionX: landscape ? settings.landscapeCardBackPositionX ?? settings.cardBackPositionX : settings.cardBackPositionX,
        cardBackPositionY: landscape ? settings.landscapeCardBackPositionY ?? settings.cardBackPositionY : settings.cardBackPositionY,
    };
}

/** Older projects had one calibration for both orientations. Copy that calibration
 * into both profiles when loading them, without touching explicit new values (even zero).
 */
export function migrateLandscapeOffsets<T extends Partial<PositionOffsetSettings>>(settings: T): T {
    return {
        ...settings,
        ...(settings.landscapeCardPositionX === undefined && settings.cardPositionX !== undefined
            ? { landscapeCardPositionX: settings.cardPositionX } : {}),
        ...(settings.landscapeCardPositionY === undefined && settings.cardPositionY !== undefined
            ? { landscapeCardPositionY: settings.cardPositionY } : {}),
        ...(settings.landscapeCardBackPositionX === undefined && settings.cardBackPositionX !== undefined
            ? { landscapeCardBackPositionX: settings.cardBackPositionX } : {}),
        ...(settings.landscapeCardBackPositionY === undefined && settings.cardBackPositionY !== undefined
            ? { landscapeCardBackPositionY: settings.cardBackPositionY } : {}),
    };
}
