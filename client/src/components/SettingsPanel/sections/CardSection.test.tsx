import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

// Mock hoisted values
const mockState = vi.hoisted(() => ({
    columns: 3,
    rows: 3,
    bleedEdgeWidth: 3,
    bleedEdge: true,
    pageWidth: 8.5,
    pageHeight: 11,
    pageSizeUnit: 'in' as 'in' | 'mm',
    cardSpacingMm: 0,
    cardPositionX: 0,
    cardPositionY: 0,
    landscapeCardPositionX: 0,
    landscapeCardPositionY: 0,
    useCustomBackOffset: false,
    cardBackPositionX: 0,
    cardBackPositionY: 0,
    landscapeCardBackPositionX: 0,
    landscapeCardBackPositionY: 0,
    dpi: 600,
    perCardBackOffsets: {},
}));

const mockSetters = vi.hoisted(() => ({
    setCardSpacingMm: vi.fn(),
    setCardPositionX: vi.fn(),
    setCardPositionY: vi.fn(),
    setLandscapeCardPositionX: vi.fn(),
    setLandscapeCardPositionY: vi.fn(),
    setUseCustomBackOffset: vi.fn(),
    setCardBackPositionX: vi.fn(),
    setCardBackPositionY: vi.fn(),
    setLandscapeCardBackPositionX: vi.fn(),
    setLandscapeCardBackPositionY: vi.fn(),
    setDpi: vi.fn(),
}));

vi.mock('@/store/settings', () => ({
    useSettingsStore: vi.fn((selector) => {
        const state = {
            ...mockState,
            ...mockSetters,
        };
        return selector(state);
    }),
}));

vi.mock('flowbite-react', () => ({
    Label: ({ children }: { children: React.ReactNode }) => <label>{children}</label>,
    Checkbox: ({ id, checked, onChange }: { id: string; checked: boolean; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) => (
        <input type="checkbox" id={id} checked={checked} onChange={onChange} data-testid={`checkbox-${id}`} />
    ),
    Button: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => <button onClick={onClick}>{children}</button>,
    Modal: ({ children, show }: { children: React.ReactNode; show: boolean }) => show ? <div>{children}</div> : null,
    ModalHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    ModalBody: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    ModalFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/common', () => ({
    NumberInput: React.forwardRef(({ defaultValue, onChange, onBlur, placeholder, min, step, className, id, "aria-label": ariaLabel }: { defaultValue?: number; onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void; onBlur?: () => void; placeholder?: string; min?: number; step?: number; className?: string; id?: string; "aria-label"?: string }, ref: React.Ref<HTMLInputElement>) => (
        <input ref={ref} id={id} aria-label={ariaLabel} data-testid={`number-input-${placeholder || defaultValue}`} type="number" defaultValue={defaultValue} onChange={onChange} onBlur={onBlur} placeholder={placeholder} min={min} step={step} className={className} />
    )),
    AutoTooltip: ({ content }: { content: React.ReactNode }) => <span data-testid="tooltip">{typeof content === 'string' ? content : 'tip'}</span>,
}));

vi.mock('@/hooks/useInputHooks', () => ({
    useNormalizedInput: (value: number, onChange: (v: number) => void, options: { min: number; max: number }) => ({
        inputRef: { current: null },
        defaultValue: value,
        handleChange: (e: React.ChangeEvent<HTMLInputElement>) => {
            const val = parseFloat(e.target.value);
            if (!isNaN(val) && val >= options.min && val <= options.max) onChange(val);
        },
        handleBlur: vi.fn(),
        warning: value > options.max ? 'Too high' : null,
    }),
    usePositionInput: (value: number, onChange: (v: number) => void) => ({
        inputRef: { current: null },
        defaultValue: value,
        handleChange: (e: React.ChangeEvent<HTMLInputElement>) => {
            const val = parseFloat(e.target.value);
            if (!isNaN(val)) onChange(val);
        },
        handleBlur: vi.fn(),
    }),
}));

import { CardSection } from './CardSection';

describe('CardSection', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockState.dpi = 600;
        mockState.cardSpacingMm = 0;
        mockState.useCustomBackOffset = false;
        mockState.pageWidth = 8.5;
        mockState.pageHeight = 11;
    });

    describe('rendering', () => {
        it('should render Card Spacing label and input', () => {
            render(<CardSection />);
            expect(screen.getByText('Card Spacing (mm)')).toBeDefined();
        });

        it('should render Card Position Adjustment section', () => {
            render(<CardSection />);
            expect(screen.getByText('Card Position Adjustment (mm)')).toBeDefined();
            expect(screen.getByLabelText('Portrait Horizontal Offset')).toBeDefined();
            expect(screen.getByLabelText('Landscape Horizontal Offset')).toBeDefined();
            expect(screen.getByLabelText('Portrait Vertical Offset')).toBeDefined();
            expect(screen.getByLabelText('Landscape Vertical Offset')).toBeDefined();
        });

        it('should render tooltips', () => {
            render(<CardSection />);
            const tooltips = screen.getAllByTestId('tooltip');
            expect(tooltips.length).toBeGreaterThan(0);
        });
    });

    describe('card spacing', () => {
        it('should show warning when spacing exceeds max', () => {
            mockState.cardSpacingMm = 100; // Exceeds max
            render(<CardSection />);
            expect(screen.getByText('Too high')).toBeDefined();
        });
    });

    describe('card position', () => {
        it('should render horizontal offset input', () => {
            render(<CardSection />);
            expect(screen.getByLabelText('Portrait Horizontal Offset')).toBeDefined();
            expect(screen.getByLabelText('Landscape Horizontal Offset')).toBeDefined();
        });

        it('should render vertical offset input', () => {
            render(<CardSection />);
            expect(screen.getByLabelText('Portrait Vertical Offset')).toBeDefined();
            expect(screen.getByLabelText('Landscape Vertical Offset')).toBeDefined();
        });
    });

    it('updates the correct front and back profiles without changing the other orientation', () => {
        mockState.useCustomBackOffset = true;
        render(<CardSection />);
        fireEvent.change(screen.getByLabelText('Portrait Horizontal Offset'), { target: { value: '1.5' } });
        fireEvent.change(screen.getByLabelText('Landscape Vertical Offset'), { target: { value: '-2.5' } });
        fireEvent.change(screen.getByLabelText('Portrait Back Horizontal'), { target: { value: '-0.8' } });
        fireEvent.change(screen.getByLabelText('Landscape Back Vertical'), { target: { value: '3.2' } });
        expect(mockSetters.setCardPositionX).toHaveBeenCalledWith(1.5);
        expect(mockSetters.setLandscapeCardPositionY).toHaveBeenCalledWith(-2.5);
        expect(mockSetters.setCardBackPositionX).toHaveBeenCalledWith(-0.8);
        expect(mockSetters.setLandscapeCardBackPositionY).toHaveBeenCalledWith(3.2);
        expect(mockSetters.setLandscapeCardPositionX).not.toHaveBeenCalled();
        expect(mockSetters.setCardPositionY).not.toHaveBeenCalled();
        expect(mockSetters.setLandscapeCardBackPositionX).not.toHaveBeenCalled();
        expect(mockSetters.setCardBackPositionY).not.toHaveBeenCalled();
    });

    it('labels the active profile using dimensions', () => {
        const { rerender } = render(<CardSection />);
        expect(screen.getByRole('group', { name: 'Portrait (Active)' })).toBeDefined();
        mockState.pageWidth = 11;
        mockState.pageHeight = 8.5;
        rerender(<CardSection />);
        expect(screen.getByRole('group', { name: 'Landscape (Active)' })).toBeDefined();
    });

    describe('back card offset', () => {
        it('should show back offset inputs when checkbox is checked', () => {
            // Initial state: custom offset false
            mockState.useCustomBackOffset = false;
            const { rerender } = render(<CardSection />);

            expect(screen.queryByText('Back Horizontal')).toBeNull();

            // Toggle checkbox (simulated by updating mock state and rerendering, 
            // since we don't have a full userEvent setup here for the controlled component mocked state interaction)
            // In a real integration test we would click, but here we test the conditional rendering logic
            mockState.useCustomBackOffset = true;
            rerender(<CardSection />);

            expect(screen.getByLabelText('Portrait Back Horizontal')).toBeDefined();
            expect(screen.getByLabelText('Portrait Back Vertical')).toBeDefined();
            expect(screen.getByLabelText('Landscape Back Horizontal')).toBeDefined();
            expect(screen.getByLabelText('Landscape Back Vertical')).toBeDefined();
        });
    });
});
