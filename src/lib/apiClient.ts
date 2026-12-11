export async function safeReadJson<T>(response: Response): Promise<T> {
  const rawBody = await response.text();
  const trimmed = rawBody.trim();

  if (!trimmed) {
    if (!response.ok) {
      throw new Error(`Server returned an empty error response (HTTP ${response.status}).`);
    }
    return {} as T;
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    if (response.status === 404 || trimmed.toLowerCase().includes('page')) {
      throw new Error(
        `API endpoint unreachable (HTTP ${response.status}). Make sure the full-stack server is running with "npm run dev" and try again.`
      );
    }
    if (response.status === 413) {
      throw new Error('The uploaded statement is too large for one request. Try a smaller CSV or split it by month.');
    }
    if (response.status === 502 || response.status === 504) {
      throw new Error(
        `Request timed out through the server proxy (HTTP ${response.status}). Try uploading a smaller CSV or fewer lines.`
      );
    }
    const preview = trimmed.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 120);
    throw new Error(`Unexpected non-JSON response (HTTP ${response.status}): ${preview}`);
  }
}

export function splitStatementIntoChunks(
  rawText: string,
  maxLinesPerChunk = 40,
  maxCharsPerChunk = 12000
): string[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length <= maxLinesPerChunk && rawText.length <= maxCharsPerChunk) {
    return [rawText.trim()];
  }

  const firstLine = lines[0] ?? '';
  const looksLikeCsvHeader =
    firstLine.includes(',') &&
    /(date|narration|description|particular|merchant|debit|credit|amount|withdrawal|deposit|balance)/i.test(
      firstLine
    );

  const headerLine = looksLikeCsvHeader ? firstLine : null;
  const dataLines = headerLine ? lines.slice(1) : lines;

  const chunks: string[] = [];
  let current: string[] = headerLine ? [headerLine] : [];
  let currentChars = headerLine ? headerLine.length + 1 : 0;

  for (const line of dataLines) {
    const exceedsLines = current.length - (headerLine ? 1 : 0) >= maxLinesPerChunk;
    const exceedsChars = currentChars + line.length + 1 > maxCharsPerChunk;

    if ((exceedsLines || exceedsChars) && current.length > (headerLine ? 1 : 0)) {
      chunks.push(current.join('\n'));
      current = headerLine ? [headerLine] : [];
      currentChars = headerLine ? headerLine.length + 1 : 0;
    }

    current.push(line);
    currentChars += line.length + 1;
  }

  if (current.length > (headerLine ? 1 : 0)) {
    chunks.push(current.join('\n'));
  }

  return chunks.length > 0 ? chunks : [rawText.trim()];
}
