import { UserError } from '../errors';
import { htmlToText } from '../markup';
import { TEXT_EXTENSIONS } from '../limits';

/** Decodes a plain-text (or HTML) file with the chosen encoding; rejects unsupported or binary content. */
export function readPlainText(data: ArrayBuffer, extension: string, encoding: string): string {
  if (!TEXT_EXTENSIONS.includes(extension)) {
    throw new UserError('unsupportedFile');
  }

  let text: string;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(data);
  } catch {
    throw new UserError('encodingFailed');
  }
  if (text.includes('\0')) throw new UserError('fileMismatch');

  return extension === 'html' || extension === 'htm' ? htmlToText(text) : text;
}
