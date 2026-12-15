export function HouseMark() {
    return (
        <>
            <path d="M1 14.5Q1 13 2.2 12L15.8 1.8Q18 0 20.2 1.8L34 12.2a2.3 2.3 0 0 1-1.4 4.1H24a4 4 0 0 1-2.4-.8L18 12.8 1 25.6z" />
            <path d="m1 30.1 14.8-11.2a3.6 3.6 0 0 1 4.4 0L23 21h9.5a2.5 2.5 0 0 1 2.5 2.5V27H21l-3.1-2.3L5.2 34.3A2.6 2.6 0 0 1 1 32.2zM11 35l7-5.3 2.4 1.8H35v1a2.5 2.5 0 0 1-2.5 2.5z" />
        </>
    );
}

export function Wordmark() {
    return (
        <span className="eu-brand" aria-label="Euda" role="img">
            <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
                <HouseMark />
            </svg>
            euda
        </span>
    );
}
