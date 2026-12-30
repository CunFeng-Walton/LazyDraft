interface PreviewController {
  init(): void;
  enable(): void;
  disable(options?: { contentChanged?: boolean }): void;
  toggle(): void;
  focus(): void;
  isEnabled(): boolean;
}
interface SyntaxController {
  init(): void;
  enable(): void;
  disable(): void;
  toggle(): void;
  isEnabled(): boolean;
  setLanguage(language: string): void;
  getLanguage(): string;
  onFileImported(filename: string): void;
  triggerRecolor(): void;
  syncMetrics(): void;
}
interface PreviewMarkedToken {
  text?: string;
  raw?: string;
  href?: string;
  title?: string | null;
  tokens?: unknown[];
  checked?: boolean;
  lang?: string;
}
interface PreviewMarkedRenderer {
  parser: { parseInline(tokens: unknown[], renderer?: unknown): string; textRenderer: unknown };
}
interface PreviewMarked {
  use(options: { renderer: {
    html(this: PreviewMarkedRenderer, token: PreviewMarkedToken): string;
    image(this: PreviewMarkedRenderer, token: PreviewMarkedToken): string;
    link(this: PreviewMarkedRenderer, token: PreviewMarkedToken): string;
    checkbox(this: PreviewMarkedRenderer, token: PreviewMarkedToken): string;
    code(this: PreviewMarkedRenderer, token: PreviewMarkedToken): string | false;
  } }): void;
  parse(source: string): string;
}
interface PreviewMermaid {
  initialize(options: object): void;
  render(id: string, source: string): Promise<{ svg: string }>;
}
interface QrEncoder {
  QrCode: { Ecc: { MEDIUM: object }; encodeSegments(segments: object[], ecc: object): { size: number; getModule(x: number, y: number): boolean } };
  QrSegment: { makeEci(value: number): object; makeBytes(bytes: Uint8Array): object };
}
interface Window {
  MarkdownPreview: PreviewController;
  HtmlPreview: PreviewController;
  SyntaxHighlighter: SyntaxController;
  initTextQr(textarea: HTMLTextAreaElement): void;
  marked: { Marked: new (options: { gfm: boolean; breaks: boolean }) => PreviewMarked };
  DOMPurify: { sanitize(input: string, options: object): string };
  mermaid: PreviewMermaid;
  Prism: { languages: Record<string, object>; highlight(text: string, grammar: object, language: string): string };
  qrcodegen: QrEncoder;
}
