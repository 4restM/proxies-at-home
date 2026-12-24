import { useSettingsStore } from "@/store/settings";
import { Label, Checkbox, Button } from "flowbite-react";
import { NumberInput } from "@/components/common";
import { useNormalizedInput, usePositionInput } from "@/hooks/useInputHooks";
import { AutoTooltip } from "@/components/common";
import { useMemo, useState } from "react";
import { PerCardOffsetModal } from "@/components/PerCardOffsetModal";
import { WrenchIcon } from "lucide-react";
import { CONSTANTS } from "@/constants/commonConstants";
import { getPageOrientation } from "@/helpers/positionOffsets";


type OffsetPairProps = {
    orientation: "portrait" | "landscape";
    active: boolean;
    back?: boolean;
    x: number;
    y: number;
    setX: (value: number) => void;
    setY: (value: number) => void;
};

function OffsetPair({ orientation, active, back = false, x, y, setX, setY }: OffsetPairProps) {
    const xInput = usePositionInput(x, setX);
    const yInput = usePositionInput(y, setY);
    const label = orientation === "portrait" ? "Portrait" : "Landscape";
    const prefix = `${orientation}-${back ? "back" : "front"}`;
    const xLabel = back ? "Back Horizontal" : "Horizontal Offset";
    const yLabel = back ? "Back Vertical" : "Vertical Offset";
    return (
        <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                {label} {active && <span className="ml-1 text-xs font-normal text-green-600 dark:text-green-400">(Active)</span>}
            </legend>
            <div className="grid grid-cols-2 gap-3">
                <div>
                    <div className="flex items-center justify-between">
                        <Label htmlFor={`${prefix}-x`}>{xLabel}</Label>
                        <AutoTooltip content="Positive = right, negative = left" />
                    </div>
                    <NumberInput id={`${prefix}-x`} aria-label={`${label} ${xLabel}`}
                        ref={xInput.inputRef} className="w-full" step={0.1}
                        defaultValue={xInput.defaultValue} onChange={xInput.handleChange}
                        onBlur={xInput.handleBlur} placeholder="-0.0" />
                </div>
                <div>
                    <div className="flex items-center justify-between">
                        <Label htmlFor={`${prefix}-y`}>{yLabel}</Label>
                        <AutoTooltip content="Positive = down, negative = up" />
                    </div>
                    <NumberInput id={`${prefix}-y`} aria-label={`${label} ${yLabel}`}
                        ref={yInput.inputRef} className="w-full" step={0.1}
                        defaultValue={yInput.defaultValue} onChange={yInput.handleChange}
                        onBlur={yInput.handleBlur} placeholder="-0.0" />
                </div>
            </div>
        </fieldset>
    );
}

export function CardSection() {
    const columns = useSettingsStore((state) => state.columns);
    const rows = useSettingsStore((state) => state.rows);
    const bleedEdgeWidth = useSettingsStore((state) => state.bleedEdgeWidth);
    const bleedEdge = useSettingsStore((state) => state.bleedEdge);
    const pageWidth = useSettingsStore((state) => state.pageWidth);
    const pageHeight = useSettingsStore((state) => state.pageHeight);
    const pageUnit = useSettingsStore((state) => state.pageSizeUnit);
    const cardSpacingMm = useSettingsStore((state) => state.cardSpacingMm);
    const cardPositionX = useSettingsStore((state) => state.cardPositionX);
    const cardPositionY = useSettingsStore((state) => state.cardPositionY);
    const landscapeCardPositionX = useSettingsStore((state) => state.landscapeCardPositionX);
    const landscapeCardPositionY = useSettingsStore((state) => state.landscapeCardPositionY);
    const useCustomBackOffset = useSettingsStore((state) => state.useCustomBackOffset);
    const cardBackPositionX = useSettingsStore((state) => state.cardBackPositionX);
    const cardBackPositionY = useSettingsStore((state) => state.cardBackPositionY);
    const landscapeCardBackPositionX = useSettingsStore((state) => state.landscapeCardBackPositionX);
    const landscapeCardBackPositionY = useSettingsStore((state) => state.landscapeCardBackPositionY);

    const setCardSpacingMm = useSettingsStore((state) => state.setCardSpacingMm);
    const setCardPositionX = useSettingsStore((state) => state.setCardPositionX);
    const setCardPositionY = useSettingsStore((state) => state.setCardPositionY);
    const setLandscapeCardPositionX = useSettingsStore((state) => state.setLandscapeCardPositionX);
    const setLandscapeCardPositionY = useSettingsStore((state) => state.setLandscapeCardPositionY);
    const setUseCustomBackOffset = useSettingsStore((state) => state.setUseCustomBackOffset);
    const setCardBackPositionX = useSettingsStore((state) => state.setCardBackPositionX);
    const setCardBackPositionY = useSettingsStore((state) => state.setCardBackPositionY);
    const setLandscapeCardBackPositionX = useSettingsStore((state) => state.setLandscapeCardBackPositionX);
    const setLandscapeCardBackPositionY = useSettingsStore((state) => state.setLandscapeCardBackPositionY);

    const [showPerCardModal, setShowPerCardModal] = useState(false);

    const pageWmm = pageUnit === "mm" ? pageWidth : pageWidth * CONSTANTS.MM_PER_IN;
    const pageHmm = pageUnit === "mm" ? pageHeight : pageHeight * CONSTANTS.MM_PER_IN;

    const cardWmm = CONSTANTS.CARD_WIDTH_MM + (bleedEdge ? 2 * bleedEdgeWidth : 0);
    const cardHmm = CONSTANTS.CARD_HEIGHT_MM + (bleedEdge ? 2 * bleedEdgeWidth : 0);

    const maxSpacingMm = useMemo(() => {
        const xDen = Math.max(1, columns - 1);
        const yDen = Math.max(1, rows - 1);

        const roomX = pageWmm - columns * cardWmm;
        const roomY = pageHmm - rows * cardHmm;

        const maxX = xDen > 0 ? Math.floor(Math.max(0, roomX / xDen)) : 0;
        const maxY = yDen > 0 ? Math.floor(Math.max(0, roomY / yDen)) : 0;

        return Math.floor(Math.min(maxX, maxY));
    }, [pageWmm, pageHmm, columns, rows, cardWmm, cardHmm]);

    const cardSpacingInput = useNormalizedInput(
        cardSpacingMm,
        (value) => setCardSpacingMm(value),
        { min: 0, max: maxSpacingMm }
    );

    const activeOrientation = getPageOrientation(pageWidth, pageHeight);

    return (
        <div className="space-y-4">
            <div className="flex flex-col space-y-2">
                <Label className="font-bold">Advanced Positioning</Label>
                <div className="flex items-center gap-2 pt-2">
                    <Button
                        color="green"
                        onClick={() => setShowPerCardModal(true)}
                        className="flex-1 gap-2"
                    >
                        <WrenchIcon className="h-5 w-5" />
                        Card Back Alignement Tool
                    </Button>
                    <AutoTooltip content="Adjust position and rotation for each card back individually. Use this to fine-tune alignment for each position in the grid." />
                </div>
            </div>

            <div>

                <div className="flex flex-col space-y-2">
                    <Label className="font-bold">Basic Positioning</Label>
                    <div className="flex items-center justify-between relative">
                        <Label>Card Spacing (mm)</Label>
                        {cardSpacingInput.warning && (
                            <span className="absolute right-8 text-xs text-red-500 font-medium animate-pulse">
                                {cardSpacingInput.warning}
                            </span>
                        )}
                        <AutoTooltip
                            content={
                                <div className="whitespace-nowrap">
                                    Max that fits with current layout: {maxSpacingMm} mm
                                </div>
                            }
                        />
                    </div>
                </div>
                <NumberInput
                    ref={cardSpacingInput.inputRef}
                    className="w-full"
                    min={0}
                    step={0.5}
                    defaultValue={cardSpacingInput.defaultValue}
                    onChange={cardSpacingInput.handleChange}
                    onBlur={cardSpacingInput.handleBlur}
                    placeholder={cardSpacingMm.toString()}
                />
            </div>

            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <Label>Card Position Adjustment (mm)</Label>
                    <AutoTooltip content="Set independent printer calibration for portrait and landscape paper. The active profile follows the actual page dimensions." />
                </div>
                <OffsetPair orientation="portrait" active={activeOrientation === "portrait"}
                    x={cardPositionX} y={cardPositionY} setX={setCardPositionX} setY={setCardPositionY} />
                <OffsetPair orientation="landscape" active={activeOrientation === "landscape"}
                    x={landscapeCardPositionX} y={landscapeCardPositionY}
                    setX={setLandscapeCardPositionX} setY={setLandscapeCardPositionY} />
            </div>

            <div className="space-y-3">
                <div className="flex items-center gap-2">
                    <Checkbox
                        id="useCustomBackOffset"
                        checked={useCustomBackOffset}
                        onChange={(e) => setUseCustomBackOffset(e.target.checked)}
                    />
                    <Label htmlFor="useCustomBackOffset" className="cursor-pointer select-none">
                        Separate Back Offset
                    </Label>
                    <AutoTooltip content="Use independent back offsets for each orientation in Backs Only and Duplex Printing. When disabled, backs use the active front offsets." />
                </div>

                {useCustomBackOffset && (
                    <>
                        <OffsetPair orientation="portrait" active={activeOrientation === "portrait"} back
                            x={cardBackPositionX} y={cardBackPositionY}
                            setX={setCardBackPositionX} setY={setCardBackPositionY} />
                        <OffsetPair orientation="landscape" active={activeOrientation === "landscape"} back
                            x={landscapeCardBackPositionX} y={landscapeCardBackPositionY}
                            setX={setLandscapeCardBackPositionX} setY={setLandscapeCardBackPositionY} />
                    </>
                )}
            </div>

            <PerCardOffsetModal
                isOpen={showPerCardModal}
                onClose={() => setShowPerCardModal(false)}
            />
        </div>
    );
}
