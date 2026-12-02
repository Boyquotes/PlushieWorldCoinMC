/** Copies text; false if the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  // Browsers offer the clipboard only to secure pages (https or localhost), not to http://192.168.x.x.
  if (!navigator.clipboard) return copyFromField(text);
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyFromField(text);
  }
}

/** The older way, which works on any page. */
function copyFromField(text: string): boolean {
  const field = document.createElement('textarea');
  field.value = text;
  document.body.append(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  return copied;
}
