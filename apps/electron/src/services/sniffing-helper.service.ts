import EventEmitter from "node:events";
import { provide } from "@inversifyjs/binding-decorators";
import {
  DownloadType,
  matchPageUrl,
  matchRequestUrl,
} from "@mediago/shared-common";
import { type OnSendHeadersListenerDetails, session } from "electron";
import { inject, injectable } from "inversify";
import { formatHeaders, PERSIST_WEBVIEW, PRIVACY_WEBVIEW } from "../utils";
import ElectronLogger from "../vendor/ElectronLogger";
import { CapturedPage } from "./captured-page";

export interface SourceParams {
  url: string;
  documentURL: string;
  name: string;
  type: DownloadType;
  headers?: string;
  captureGeneration?: number;
}

interface PageInfo {
  title: string;
  url: string;
}

@injectable()
@provide()
export class SniffingHelper extends EventEmitter {
  private pageInfo: PageInfo = { title: "", url: "" };
  private readonly prepareDelay = 1000;
  private checkTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly captures = new CapturedPage();
  private webContentsId = 0;
  private accepting = false;

  beginPage(pageInfo: PageInfo, webContentsId: number, accepting = false) {
    this.pageInfo = pageInfo;
    if (this.checkTimer) {
      clearTimeout(this.checkTimer);
      this.checkTimer = null;
    }
    this.webContentsId = webContentsId;
    this.accepting = accepting;
    return this.captures.begin(pageInfo.url);
  }

  snapshot() {
    return this.captures.snapshot();
  }

  constructor(
    @inject(ElectronLogger)
    private readonly logger: ElectronLogger,
  ) {
    super();
  }

  pluginReady() {
    // empty
  }

  update(pageInfo: PageInfo, committed = false) {
    if (!committed && (!this.accepting || pageInfo.url !== this.pageInfo.url))
      return;
    this.pageInfo = pageInfo;
    this.captures.updateURL(pageInfo.url);
    this.accepting = true;
    // Cancel pending check from previous page
    if (this.checkTimer) {
      clearTimeout(this.checkTimer);
      this.checkTimer = null;
    }
  }

  checkPageInfo() {
    // Cancel any pending check
    if (this.checkTimer) {
      clearTimeout(this.checkTimer);
    }

    // Capture current page info to avoid race conditions
    const pageInfo = { ...this.pageInfo };

    this.checkTimer = setTimeout(() => {
      this.checkTimer = null;
      const filter = matchPageUrl(pageInfo.url);
      if (filter) {
        this.send({
          url: pageInfo.url,
          documentURL: pageInfo.url,
          name: pageInfo.title,
          type: filter.type,
        });
      }
    }, this.prepareDelay);
  }

  start(privacy: boolean = false) {
    const partition = privacy ? PRIVACY_WEBVIEW : PERSIST_WEBVIEW;
    const viewSession = session.fromPartition(partition);
    viewSession.webRequest.onSendHeaders(this.onSendHeaders);
  }

  send = (item: SourceParams) => {
    if (!this.accepting) return;
    const captured = this.captures.add(item);
    if (!captured) return;

    this.logger.info(`[SniffingHelper] send: ${item.url}`);
    this.emit("source", captured);
  };

  private onSendHeaders = (details: OnSendHeadersListenerDetails): void => {
    if (!this.accepting || details.webContentsId !== this.webContentsId) return;
    const topURL = details.frame?.top?.url;
    if (!topURL || topURL !== this.pageInfo.url) return;
    const { url, requestHeaders } = details;
    const { title, url: documentURL } = this.pageInfo;

    const filter = matchRequestUrl(url);
    if (filter) {
      this.send({
        url,
        documentURL,
        name: title,
        type: filter.type,
        headers: formatHeaders(requestHeaders),
      });
    }
  };
}
