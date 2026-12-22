// Aurea web görünümü (iPhone): siteyi açar; dış linkler Safari'de, alert/confirm/prompt yerel pencerelerde,
// indirilen dosyalar (ör. Ayarlar → Tam yedek) paylaş/Dosyalar'a kaydet penceresinde, mikrofon yalnızca Aurea için.
import SwiftUI
import WebKit

// iPad: yön değişince sayfaya bildirilir (dikeyde telefon düzeni, yatayda tablet düzeni). Sayfa yenilenmez:
// eskiden yenileniyordu (açık not / tarif kapanıyor, geçiş takılıyordu); artık canlı geçiş.
final class AureaWKWebView: WKWebView {
    private var portrait: Bool?
    override func layoutSubviews() {
        super.layoutSubviews()
        syncOrientation(force: false)
    }
    func syncOrientation(force: Bool) {
        guard UIDevice.current.userInterfaceIdiom == .pad, let win = window else { return }
        let size = win.bounds.size                 // klavye açılınca küçülmez
        guard size.width > 0 else { return }
        let p = size.height > size.width
        if force || p != portrait {
            portrait = p
            evaluateJavaScript("window.__aureaOrient && window.__aureaOrient(\(p))", completionHandler: nil)
        }
    }
}

struct AureaWebView: UIViewRepresentable {
    let url: URL

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()                 // kayıtlar uygulamada kalıcı saklanır
        config.allowsInlineMediaPlayback = true
        // Sayfaya cihazı bildir: iPhone'a özel düzen yalnızca "phone"da, iPad "tablet" (Mac uygulaması hiçbirini göndermez)
        let device = UIDevice.current.userInterfaceIdiom == .pad ? "tablet" : "phone"
        // __AUREA_ZOOM: yön değişimini uygulama bildirir (window.__aureaOrient); sayfa yön değişince yeniden yüklenmez
        config.userContentController.addUserScript(WKUserScript(source: "window.__AUREA_DEVICE = \"\(device)\"; window.__AUREA_ZOOM = true;",
                                                                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // Apple Watch köprüsü: web uygulaması bugünün özetini buradan saate gönderir
        config.userContentController.add(WatchBridge.shared, name: "aureaWatch")
        #if DEBUG
        // Yalnızca geliştirme: simülatör testlerinde örnek veri / sayfa geçişi için betik (-AUREA_JS "...")
        if let js = UserDefaults.standard.string(forKey: "AUREA_JS") {
            config.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        #endif
        let wv = AureaWKWebView(frame: .zero, configuration: config)
        wv.navigationDelegate = context.coordinator
        wv.uiDelegate = context.coordinator
        wv.allowsBackForwardNavigationGestures = true
        wv.scrollView.contentInsetAdjustmentBehavior = .never // güvenli alanları sayfa kendisi yönetir
        wv.scrollView.bouncesZoom = false                      // yakınlaştırma / uzaklaştırma yok
        wv.scrollView.bounces = false                          // sayfa başında / sonunda esneyip koyu boşluk göstermesin
        wv.isOpaque = false
        wv.backgroundColor = .systemBackground
        #if DEBUG
        if #available(iOS 16.4, *) { wv.isInspectable = true } // Safari → Geliştir menüsünden incelenebilir
        #endif
        context.coordinator.webView = wv
        context.coordinator.home = url
        WatchBridge.shared.webView = wv
        wv.load(URLRequest(url: url))
        return wv
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
        weak var webView: WKWebView?
        var home: URL?
        private var retryT: Timer?
        private var downloads: [WKDownload: URL] = [:]

        private func isExternal(_ url: URL) -> Bool {
            guard let s = url.scheme, s == "http" || s == "https" else { return false }
            return url.host != AureaSite.host || !url.path.hasPrefix(AureaSite.url.path)
        }
        private func topVC() -> UIViewController? {
            let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
            var vc = scene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
            while let p = vc?.presentedViewController { vc = p }
            return vc
        }

        // ---- gezinme ----
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if action.shouldPerformDownload { return decisionHandler(.download) }
            if let url = action.request.url {
                if let s = url.scheme, ["mailto", "tel", "sms", "maps"].contains(s) {
                    UIApplication.shared.open(url); return decisionHandler(.cancel)
                }
                if isExternal(url), action.navigationType == .linkActivated {
                    UIApplication.shared.open(url); return decisionHandler(.cancel)
                }
            }
            decisionHandler(.allow)
        }
        func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                     decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
            decisionHandler(response.canShowMIMEType ? .allow : .download)
        }
        func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
        func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

        // Yakınlaştırma kapalı: sayfa her yüklendiğinde iki parmak hareketi devre dışı
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            WatchBridge.shared.pageLoaded()
            (webView as? AureaWKWebView)?.syncOrientation(force: true)
            webView.scrollView.pinchGestureRecognizer?.isEnabled = false
            // iPad dikeyde sayfa telefon genişliğinde çizilip ekrana büyütülür; o ölçek korunur
            if UIDevice.current.userInterfaceIdiom != .pad { webView.scrollView.setZoomScale(1, animated: false) }
        }

        // İnternet yoksa sade uyarı (service worker önbelleği varsa sayfa zaten açılır)
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            let html = """
            <html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
            <body style="font-family:-apple-system;display:flex;height:100vh;margin:0;align-items:center;justify-content:center;text-align:center;color:#5c122a">
            <div><h2>Aurea</h2><p>İnternet bağlantısı yok.<br>Bağlanınca uygulamayı yeniden aç.</p></div></body></html>
            """
            webView.loadHTMLString(html, baseURL: nil)
            // Bağlantı gelince kendiliğinden yeniden dene (uygulamayı kapatıp açmaya gerek kalmasın)
            retryT?.invalidate()
            retryT = Timer.scheduledTimer(withTimeInterval: 5, repeats: false) { [weak self, weak webView] _ in
                guard let self, let webView, let home = self.home else { return }
                webView.load(URLRequest(url: home))
            }
        }

        // iOS arka planda sayfanın işlemini kapatırsa (bellek) sayfa boş / bozuk kalmasın: yeniden yükle
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            if let u = webView.url, u.scheme?.hasPrefix("http") == true { webView.reload() }
            else if let home { webView.load(URLRequest(url: home)) }
        }

        // target="_blank": dış link → Safari; iç içerik (ör. diyet dosyası) → üstte açılan ayrı görünüm
        func webView(_ webView: WKWebView, createWebViewWith config: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = action.request.url, isExternal(url) { UIApplication.shared.open(url); return nil }
            let popup = WKWebView(frame: .zero, configuration: config)
            popup.navigationDelegate = self; popup.uiDelegate = self
            let vc = UIViewController(); vc.view = popup
            let nav = UINavigationController(rootViewController: vc)
            vc.navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .close, primaryAction: UIAction { _ in nav.dismiss(animated: true) })
            topVC()?.present(nav, animated: true)
            return popup
        }
        func webViewDidClose(_ webView: WKWebView) {
            if webView !== self.webView { topVC()?.dismiss(animated: true) }
        }

        // ---- alert / confirm / prompt ----
        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let a = UIAlertController(title: "Aurea", message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler() })
            guard let vc = topVC() else { return completionHandler() }
            vc.present(a, animated: true)
        }
        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let a = UIAlertController(title: "Aurea", message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Vazgeç", style: .cancel) { _ in completionHandler(false) })
            a.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler(true) })
            guard let vc = topVC() else { return completionHandler(false) }
            vc.present(a, animated: true)
        }
        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            let a = UIAlertController(title: "Aurea", message: prompt, preferredStyle: .alert)
            a.addTextField { $0.text = defaultText }
            a.addAction(UIAlertAction(title: "Vazgeç", style: .cancel) { _ in completionHandler(nil) })
            a.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
            guard let vc = topVC() else { return completionHandler(nil) }
            vc.present(a, animated: true)
        }

        // Mikrofon: yalnızca Aurea sitesi için (sesli asistan)
        func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                     initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                     decisionHandler: @escaping (WKPermissionDecision) -> Void) {
            decisionHandler(origin.host == AureaSite.host && type == .microphone ? .prompt : .deny)
        }

        // ---- indirme: geçici klasöre yaz, sonra paylaş / Dosyalar'a kaydet ----
        func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                      suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent("indirilenler", isDirectory: true)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let dest = dir.appendingPathComponent(suggestedFilename)
            try? FileManager.default.removeItem(at: dest)
            downloads[download] = dest
            completionHandler(dest)
        }
        func downloadDidFinish(_ download: WKDownload) {
            guard let url = downloads.removeValue(forKey: download), let vc = topVC() else { return }
            let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            share.popoverPresentationController?.sourceView = vc.view
            vc.present(share, animated: true)
        }
        func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
            downloads.removeValue(forKey: download)
            let a = UIAlertController(title: "Aurea", message: "Dosya kaydedilemedi: \(error.localizedDescription)", preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Tamam", style: .default))
            topVC()?.present(a, animated: true)
        }
    }
}
