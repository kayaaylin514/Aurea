// Aurea · Mac uygulaması
// Aurea sitesini kendi penceresinde açar. Siteye her push'tan sonra uygulama da kendiliğinden güncellenir.
import Cocoa
import WebKit

let siteURL = URL(string: "https://kayaaylin514.github.io/Aurea/")!
let siteHost = siteURL.host!

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    var window: NSWindow!
    var webView: WKWebView!
    var popups: [NSWindow] = []
    var napGuard: NSObjectProtocol?

    func applicationDidFinishLaunching(_ note: Notification) {
        buildMenu()

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()          // veriler uygulamada kalıcı saklanır
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")
        webView = makeWebView(config)

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1400, height: 900),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                          backing: .buffered, defer: false)
        window.title = "Aurea"
        window.minSize = NSSize(width: 420, height: 600)
        window.center()
        window.setFrameAutosaveName("AureaMain")     // pencere boyutu ve yeri hatırlanır
        window.contentView = webView
        window.makeKeyAndOrderFront(nil)

        // Sesli asistan küçültülmüşken de dinleyebilsin diye uygulama "uykuya" (App Nap) alınmaz.
        napGuard = ProcessInfo.processInfo.beginActivity(options: [.userInitiatedAllowingIdleSystemSleep],
                                                        reason: "Aurea sesli asistan dinleme modu")

        webView.load(URLRequest(url: pendingURL ?? siteURL))
        pendingURL = nil
        NSApp.activate(ignoringOtherApps: true)
    }

    // aurea://listen → Aurea açılır ve asistan direkt dinlemeye başlar (Siri kestirmesi için).
    var pendingURL: URL?
    func application(_ application: NSApplication, open urls: [URL]) {
        guard let u = urls.first, u.scheme == "aurea" else { return }
        let target = URL(string: siteURL.absoluteString + (u.host == "listen" ? "#listen" : ""))!
        if let wv = webView {
            wv.load(URLRequest(url: target))
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        } else {
            pendingURL = target
        }
    }

    // Mikrofon: sadece Aurea sitesi için izin ver (sesli asistan).
    @available(macOS 12.0, *)
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.host == siteHost && type == .microphone ? .grant : .deny)
    }

    func makeWebView(_ config: WKWebViewConfiguration) -> WKWebView {
        let wv = WKWebView(frame: .zero, configuration: config)
        wv.navigationDelegate = self
        wv.uiDelegate = self
        wv.allowsBackForwardNavigationGestures = true
        wv.allowsMagnification = true
        return wv
    }

    // Pencere kapanınca uygulama da kapansın.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag { window.makeKeyAndOrderFront(nil) }
        return true
    }

    // Aurea dışındaki linkler (YouTube vb.) varsayılan tarayıcıda açılır.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // <a download> (ör. Ayarlar → Tam yedek al) → dosya olarak indir
        if action.shouldPerformDownload { return decisionHandler(.download) }
        if let url = action.request.url, isExternal(url), action.navigationType == .linkActivated {
            NSWorkspace.shared.open(url)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    // Gösterilemeyen içerik (zip, json…) da indirilir.
    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    // ---- İndirme: kaydetme penceresi (Aurea yedekleri için varsayılan klasör OneDrive/Aurea Backup) ----
    func backupFolder() -> URL? {
        let fm = FileManager.default
        let cloud = fm.homeDirectoryForCurrentUser.appendingPathComponent("Library/CloudStorage")
        guard let items = try? fm.contentsOfDirectory(atPath: cloud.path) else { return nil }
        for d in items where d.hasPrefix("OneDrive") {
            let u = cloud.appendingPathComponent(d).appendingPathComponent("Aurea Backup")
            var isDir: ObjCBool = false
            if fm.fileExists(atPath: u.path, isDirectory: &isDir), isDir.boolValue { return u }
        }
        return nil
    }
    func chooseDestination(_ name: String) -> URL? {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = name
        panel.canCreateDirectories = true
        if name.hasPrefix("Aurea-"), let dir = backupFolder() { panel.directoryURL = dir }
        else { panel.directoryURL = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first }
        return panel.runModal() == .OK ? panel.url : nil
    }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        guard let url = chooseDestination(suggestedFilename) else { return completionHandler(nil) }
        // Kayıt penceresinde "Değiştir" onaylandıysa eski dosya kaldırılır (WebKit var olan dosyanın üzerine yazmaz)
        if FileManager.default.fileExists(atPath: url.path) { try? FileManager.default.removeItem(at: url) }
        completionHandler(url)
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        let a = NSAlert(); a.messageText = "Aurea"; a.informativeText = "Dosya kaydedilemedi: \(error.localizedDescription)"
        a.runModal()
    }

    func isExternal(_ url: URL) -> Bool {
        guard let scheme = url.scheme, scheme == "http" || scheme == "https" else { return false }
        return url.host != siteHost || !url.path.hasPrefix(siteURL.path)
    }

    // target="_blank": dış link → tarayıcı; diyet dosyası gibi iç içerik → yeni Aurea penceresi.
    func webView(_ webView: WKWebView, createWebViewWith config: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, isExternal(url) {
            NSWorkspace.shared.open(url)
            return nil
        }
        let wv = makeWebView(config)
        let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1000, height: 800),
                         styleMask: [.titled, .closable, .miniaturizable, .resizable],
                         backing: .buffered, defer: false)
        w.title = "Aurea"
        w.isReleasedWhenClosed = false
        w.contentView = wv
        w.center()
        w.makeKeyAndOrderFront(nil)
        popups.append(w)
        return wv
    }

    func webViewDidClose(_ webView: WKWebView) {
        popups.first { $0.contentView === webView }?.close()
    }

    // Fotoğraf / dosya seçme.
    func webView(_ webView: WKWebView, runOpenPanelWith params: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = params.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.beginSheetModal(for: webView.window ?? window) { resp in
            completionHandler(resp == .OK ? panel.urls : nil)
        }
    }

    // alert / confirm / prompt pencereleri.
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = NSAlert(); a.messageText = "Aurea"; a.informativeText = message
        a.runModal(); completionHandler()
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = NSAlert(); a.messageText = "Aurea"; a.informativeText = message
        a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel")
        completionHandler(a.runModal() == .alertFirstButtonReturn)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        let a = NSAlert(); a.messageText = "Aurea"; a.informativeText = prompt
        let field = NSTextField(frame: NSRect(x: 0, y: 0, width: 260, height: 24))
        field.stringValue = defaultText ?? ""
        a.accessoryView = field
        a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel")
        completionHandler(a.runModal() == .alertFirstButtonReturn ? field.stringValue : nil)
    }

    // İnternet yoksa sade bir uyarı göster.
    func webView(_ webView: WKWebView, didFailProvisionalNavigation nav: WKNavigation!, withError error: Error) {
        let html = """
        <html><body style="font-family:-apple-system;display:flex;height:100vh;margin:0;align-items:center;justify-content:center;background:#fff;color:#5c122a;text-align:center">
        <div><h2>Aurea</h2><p>İnternet bağlantısı yok. Bağlanınca ⌘R ile yenile.</p></div></body></html>
        """
        webView.loadHTMLString(html, baseURL: nil)
    }

    // Sayfanın işlemi kapanırsa (bellek vb.) boş kalmasın
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { reloadPage() }

    @objc func reloadPage() {
        if webView.url?.host == siteHost { webView.reload() } else { webView.load(URLRequest(url: siteURL)) }
    }
    @objc func goHome() { webView.load(URLRequest(url: siteURL)) }

    func buildMenu() {
        let main = NSMenu()

        let appItem = NSMenuItem(); main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Aurea Hakkında", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Aurea'yı Gizle", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Aurea'dan Çık", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let editItem = NSMenuItem(); main.addItem(editItem)
        let edit = NSMenu(title: "Düzen")
        edit.addItem(withTitle: "Geri Al", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "Yinele", action: Selector(("redo:")), keyEquivalent: "Z")
        edit.addItem(.separator())
        edit.addItem(withTitle: "Kes", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Kopyala", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Yapıştır", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Tümünü Seç", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit

        let viewItem = NSMenuItem(); main.addItem(viewItem)
        let view = NSMenu(title: "Görünüm")
        view.addItem(withTitle: "Yenile", action: #selector(reloadPage), keyEquivalent: "r").target = self
        view.addItem(withTitle: "Ana Sayfa", action: #selector(goHome), keyEquivalent: "1").target = self
        view.addItem(.separator())
        view.addItem(withTitle: "Tam Ekran", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f").keyEquivalentModifierMask = [.command, .control]
        viewItem.submenu = view

        let winItem = NSMenuItem(); main.addItem(winItem)
        let win = NSMenu(title: "Pencere")
        win.addItem(withTitle: "Küçült", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        win.addItem(withTitle: "Kapat", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        winItem.submenu = win
        NSApp.windowsMenu = win

        NSApp.mainMenu = main
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
