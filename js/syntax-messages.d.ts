interface HighlightRequest {
    id: number;
    text: string;
    language: string;
}

type HighlightResponse =
    | { id: number; language: string; highlighted: string }
    | { id: number; error: string };
