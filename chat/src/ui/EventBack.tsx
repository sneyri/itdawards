import { LightDrawing } from './LightDrawing';

export function EventBack({ onBack }: { onBack(): void }) {
    return (
        <button type="button" className="event-back light-control" onClick={onBack}>
            <LightDrawing kind="back" />
            <span>К перепискам</span>
        </button>
    );
}
