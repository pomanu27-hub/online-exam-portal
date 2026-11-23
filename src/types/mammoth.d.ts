declare module 'mammoth' {
  export interface MammothResult {
    value: string; // The generated HTML
    messages: Array<{
      type: string;
      message: string;
    }>;
  }

  export function convertToHtml(
    input: { buffer: Buffer } | { path: string } | { arrayBuffer: ArrayBuffer },
    options?: any
  ): Promise<MammothResult>;

  export function extractRawText(
    input: { buffer: Buffer } | { path: string } | { arrayBuffer: ArrayBuffer },
    options?: any
  ): Promise<MammothResult>;
}
