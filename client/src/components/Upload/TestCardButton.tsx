import { useState } from "react";
import { Crosshair } from "lucide-react";
import blank from "@/assets/test-cards/blank.png?inline";
import diagnostic from "@/assets/test-cards/diagnostic.png?inline";
import bleed from "@/assets/test-cards/diagnostic-bleed.png?inline";
import { addUploadLibraryImage } from "@/helpers/dbUtils";
import { useCardImport } from "@/hooks/useCardImport";
import { useToastStore } from "@/store/toast";
import { SplitButton } from "../common/SplitButton";

const options = [
    { value: blank, label: "Blank", description: "White front for testing backs" },
    { value: diagnostic, label: "Diagnostic", description: "Alignment guides and 1 mm ticks" },
    { value: bleed, label: "Diagnostic with bleed", description: "Includes ⅛ inch of bleed on each side" },
];

export function TestCardButton({ onUploadComplete }: { onUploadComplete?: () => void }) {
    const [selected, setSelected] = useState(diagnostic);
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const { processCards } = useCardImport({ onComplete: onUploadComplete });
    const name = options.find(option => option.value === selected)!.label;

    async function addCard() {
        setBusy(true);
        try {
            const blob = await (await fetch(selected)).blob();
            const hasBuiltInBleed = selected === bleed;
            const localImageId = await addUploadLibraryImage(
                blob, hasBuiltInBleed ? "-mpc" : "-std", name, hasBuiltInBleed
            );
            await processCards([{
                name, quantity: 1, isToken: false, localImageId,
                preloadedData: { hasBuiltInBleed }, sourcePreference: "manual",
            }]);
        } catch (error) {
            console.error("Failed to add test card", error);
            useToastStore.getState().showErrorToast("Could not add the test card.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <SplitButton
            label="Add Test Card"
            sublabel={name}
            color="gray"
            icon={Crosshair}
            disabled={busy}
            onClick={addCard}
            isOpen={open}
            onToggle={() => setOpen(!open)}
            onClose={() => setOpen(false)}
            options={options}
            value={selected}
            onSelect={setSelected}
        />
    );
}
