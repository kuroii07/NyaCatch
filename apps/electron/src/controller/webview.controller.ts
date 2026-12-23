import { provide } from "@inversifyjs/binding-decorators";
import {
  type Controller,
  type DownloadTask,
  IPC,
} from "@mediago/shared-common";
import { handle } from "../core/decorators";
import { DownloaderServer } from "../services/downloader.server";
import OverlayDialogService from "../services/overlay-dialog.service";
import { TYPES } from "../types/symbols";
import { type IpcMainEvent, type IpcMainInvokeEvent } from "electron";
import MainWindow from "../windows/main.window";
import BrowserWindow from "../windows/browser.window";
import { inject, injectable } from "inversify";
import { SniffingHelper } from "../services/sniffing-helper.service";
import WebviewService from "../services/webview.service";

@injectable()
@provide(TYPES.Controller)
export default class WebviewController implements Controller {
  constructor(
    @inject(MainWindow) private readonly mainWindow: MainWindow,
    @inject(BrowserWindow) private readonly browserWindow: BrowserWindow,
    @inject(WebviewService)
    private readonly webview: WebviewService,
    @inject(DownloaderServer)
    private readonly downloaderServer: DownloaderServer,
    @inject(SniffingHelper)
    private readonly sniffingHelper: SniffingHelper,
    @inject(OverlayDialogService)
    private readonly overlayDialog: OverlayDialogService,
  ) {}

  @handle(IPC.browser.setBounds)
  async setWebviewBounds(e: IpcMainEvent, bounds: Electron.Rectangle) {
    this.webview.setBounds(bounds);
  }

  @handle(IPC.browser.loadURL)
  async browserViewLoadUrl(e: IpcMainEvent, url: string): Promise<void> {
    await this.webview.loadURL(url);
  }

  @handle(IPC.browser.back)
  async webviewGoBack(): Promise<boolean> {
    return this.webview.goBack();
  }

  @handle(IPC.browser.forward)
  async forward(event: IpcMainInvokeEvent) {
    this.assertSourceOwner(event);
    return this.webview.goForward();
  }
  @handle(IPC.browser.directory)
  async directory(event: IpcMainInvokeEvent, text?: string) {
    this.assertSourceOwner(event);
    if (text !== undefined && (typeof text !== "string" || text.length > 16384))
      throw Error("Invalid link");
    const main = this.mainWindow.window;
    if (!main || main.isDestroyed()) throw Error("Main window unavailable");
    main.webContents.send("browser:directory", text);
    if (main.isMinimized()) main.restore();
    main.show();
    main.focus();
  }

  @handle(IPC.browser.reload)
  async webviewReload() {
    await this.webview.reload();
  }

  @handle(IPC.browser.show)
  async webviewShow() {
    this.webview.show();
  }

  @handle(IPC.browser.hide)
  async webviewHide() {
    this.webview.hide();
  }

  @handle(IPC.browser.home)
  async webviewGoHome() {
    await this.webview.goHome();
  }

  @handle(IPC.browser.setUserAgent)
  async webviewChangeUserAgent(e: IpcMainEvent, isMobile: boolean) {
    this.webview.setUserAgent(isMobile);
    const client = this.downloaderServer.getClient();
    await client.setConfigKey("isMobile", isMobile);
  }

  @handle(IPC.browser.pluginReady)
  async pluginReady() {
    this.sniffingHelper.pluginReady();
  }

  private assertMainFrame(event: IpcMainInvokeEvent) {
    const owner = this.mainWindow.window?.webContents;
    if (
      !owner ||
      owner.isDestroyed() ||
      event.sender !== owner ||
      event.senderFrame !== owner.mainFrame
    ) {
      throw new Error(
        "Only the main application frame may manage website data",
      );
    }
  }

  @handle(IPC.browser.cacheInfo)
  async cacheInfo(event: IpcMainInvokeEvent) {
    this.assertMainFrame(event);
    return this.webview.cacheInfo();
  }

  private assertSourceOwner(event: IpcMainInvokeEvent) {
    const owner = [this.mainWindow.window, this.browserWindow.window].find(
      (window) =>
        window && !window.isDestroyed() && window.webContents === event.sender,
    )?.webContents;
    if (!owner || owner.isDestroyed() || event.senderFrame !== owner.mainFrame)
      throw Error(
        "Only an application main frame may inspect captured sources",
      );
  }

  @handle(IPC.browser.sourceContexts)
  async sourceContexts(event: IpcMainInvokeEvent) {
    this.assertSourceOwner(event);
    return this.webview.sourceContexts();
  }

  @handle(IPC.browser.captureSources)
  async captureSources(event: IpcMainInvokeEvent) {
    this.assertSourceOwner(event);
    return this.webview.captureSources();
  }

  @handle(IPC.browser.locateSource)
  async locateSource(event: IpcMainInvokeEvent, mediaKey: string) {
    this.assertSourceOwner(event);
    if (typeof mediaKey !== "string")
      throw Error("Invalid captured media identity");
    return this.webview.locateSource(mediaKey);
  }

  @handle(IPC.browser.clearCache)
  async clearWebviewCache(event: IpcMainInvokeEvent) {
    this.assertMainFrame(event);
    return this.webview.clearCache();
  }

  @handle(IPC.browser.clearWebsiteData)
  async clearWebsiteData(event: IpcMainInvokeEvent) {
    this.assertMainFrame(event);
    return this.webview.clearWebsiteData();
  }

  @handle(IPC.browser.showDownloadDialog)
  async showDownloadDialog(e: IpcMainEvent, data: DownloadTask[]) {
    this.overlayDialog.show(data);
  }

  @handle(IPC.browser.dismissOverlayDialog)
  async dismissOverlayDialog() {
    this.overlayDialog.hide();
  }
}
