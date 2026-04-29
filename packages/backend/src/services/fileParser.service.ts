import mammoth from 'mammoth';
import pdf from 'pdf-parse';

export interface ParsedDocument {
  text: string;
  html: string;
}

export async function parseDocx(buffer: Buffer): Promise<ParsedDocument> {
  const result = await mammoth.convertToHtml({ buffer });
  const textResult = await mammoth.extractRawText({ buffer });

  return {
    text: textResult.value,
    html: result.value,
  };
}

export async function parsePdf(buffer: Buffer): Promise<ParsedDocument> {
  const data = await pdf(buffer);

  // Convert plain text to basic HTML with paragraphs
  const html = data.text
    .split('\n\n')
    .filter((p: string) => p.trim())
    .map((p: string) => `<p>${p.trim().replace(/\n/g, '<br>')}</p>`)
    .join('\n');

  return {
    text: data.text,
    html,
  };
}

export async function parseDocument(buffer: Buffer, mimeType: string): Promise<ParsedDocument> {
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType === 'application/msword') {
    return parseDocx(buffer);
  }

  if (mimeType === 'application/pdf') {
    return parsePdf(buffer);
  }

  throw new Error(`Unsupported file type: ${mimeType}`);
}

export function getSupportedMimeTypes(): string[] {
  return [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/pdf',
  ];
}
