import type {
  CapturedRequest,
  CapturedPageSnapshot,
} from "@mediago/shared-common";

// One in-memory capture buffer belongs to one native document, not to the
// visibility/deletion state of a renderer's resource list.
export class CapturedPage {
  private generation = 0;
  private documentURL = "";
  private requests = new Map<string, CapturedRequest>();

  begin(documentURL: string) {
    this.generation++;
    this.documentURL = documentURL;
    this.requests.clear();
    return this.snapshot();
  }

  updateURL(documentURL: string) {
    this.documentURL = documentURL;
  }

  add(item: CapturedRequest) {
    if (
      !this.documentURL ||
      item.documentURL !== this.documentURL ||
      this.requests.has(item.url)
    )
      return;
    const captured = { ...item, captureGeneration: this.generation };
    this.requests.set(item.url, captured);
    // Match the existing sniff cache's bound without persisting page headers.
    if (this.requests.size > 5000)
      this.requests.delete(this.requests.keys().next().value!);
    return captured;
  }

  snapshot(): CapturedPageSnapshot {
    return {
      generation: this.generation,
      documentURL: this.documentURL,
      sources: [...this.requests.values()],
    };
  }
}
