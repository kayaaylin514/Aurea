// Aurea · iPhone ↔ Apple Watch köprüsü
// Web uygulaması (watch.js) bugünün özetini gönderir → saate iletilir (applicationContext; saat açık olmasa da son hali bekler).
// Saatten gelen işlemler (su ekle, maddeyi işaretle) sırayla saklanır ve web uygulaması hazır olunca ona uygulatılır.
import Foundation
import WatchConnectivity
import WebKit

final class WatchBridge: NSObject, WCSessionDelegate, WKScriptMessageHandler {
    static let shared = WatchBridge()
    weak var webView: WKWebView?
    private var pageReady = false
    private let pendingKey = "aurea.watch.pending"
    private let snapKey = "aurea.watch.snapshot"

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    // MARK: web → saat
    func userContentController(_ uc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "aureaWatch", let json = message.body as? String else { return }
        UserDefaults.standard.set(json, forKey: snapKey)
        pushSnapshot(json)
    }
    private func pushSnapshot(_ json: String) {
        let s = WCSession.default
        #if DEBUG
        NSLog("AUREAWATCH push state=%d paired=%d installed=%d reachable=%d len=%d", s.activationState.rawValue, s.isPaired ? 1 : 0, s.isWatchAppInstalled ? 1 : 0, s.isReachable ? 1 : 0, json.count)
        #endif
        guard WCSession.isSupported(), s.activationState == .activated, s.isPaired else { return }
        do { try s.updateApplicationContext(["snap": json]) } catch {
            #if DEBUG
            NSLog("AUREAWATCH ctx error %@", String(describing: error))
            #endif
        }
        if s.isReachable { s.sendMessage(["snap": json], replyHandler: nil, errorHandler: nil) }
    }

    // MARK: sayfa durumu
    func pageLoaded() {
        pageReady = false
        // uygulamanın bölümleri yüklensin diye kısa bekle, sonra bekleyen saat işlemlerini uygula
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
            self?.pageReady = true
            self?.flush()
        }
    }

    // MARK: saat → web
    private func enqueue(_ actions: [[String: Any]]) {
        var list = (UserDefaults.standard.array(forKey: pendingKey) as? [[String: Any]]) ?? []
        list.append(contentsOf: actions)
        UserDefaults.standard.set(list, forKey: pendingKey)
        DispatchQueue.main.async { self.flush() }
    }
    private func flush() {
        guard pageReady, let wv = webView else { return }
        let list = (UserDefaults.standard.array(forKey: pendingKey) as? [[String: Any]]) ?? []
        guard !list.isEmpty, let data = try? JSONSerialization.data(withJSONObject: list),
              let json = String(data: data, encoding: .utf8) else {
            wv.evaluateJavaScript("window.AureaWatchBridge && AureaWatchBridge.refresh()", completionHandler: nil)
            return
        }
        wv.evaluateJavaScript("window.AureaWatchBridge ? AureaWatchBridge.apply(\(json)) : false") { result, _ in
            if (result as? Bool) == true { UserDefaults.standard.removeObject(forKey: self.pendingKey) }
        }
    }
    private func handle(_ msg: [String: Any]) {
        if let actions = msg["actions"] as? [[String: Any]], !actions.isEmpty { enqueue(actions) }
        if msg["hello"] != nil, let json = UserDefaults.standard.string(forKey: snapKey) {
            DispatchQueue.main.async { self.pushSnapshot(json) }
            DispatchQueue.main.async { self.flush() }
        }
    }

    // MARK: WCSessionDelegate
    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        #if DEBUG
        NSLog("AUREAWATCH activated state=%d err=%@", state.rawValue, String(describing: error))
        #endif
        if state == .activated, let json = UserDefaults.standard.string(forKey: snapKey) {
            DispatchQueue.main.async { self.pushSnapshot(json) }
        }
    }
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) { WCSession.default.activate() }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { handle(message) }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        handle(message)
        replyHandler(["snap": UserDefaults.standard.string(forKey: snapKey) ?? ""])
    }
    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) { handle(userInfo) }
}
