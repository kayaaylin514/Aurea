// Aurea · Apple Watch veri deposu
// iPhone'daki Aurea'dan gelen bugünün özetini tutar (son hali saatte saklanır, internet / telefon yokken de görünür).
// Saatte yapılan işlemler (su ekle, işaretle) hemen ekranda görünür ve iPhone'a gönderilir; iPhone kendi kayıtlarına yazar.
import Foundation
import WatchConnectivity
import SwiftUI

struct Snapshot: Codable {
    struct Event: Codable, Identifiable { var id: String; var title: String; var time: String; var end: String; var done: Bool }
    struct Water: Codable { var total: Int; var goal: Int; var glass: Int; var quick: [Int] }
    struct Item: Codable, Identifiable { var id: String; var text: String; var done: Bool }
    var at: Double
    var date: String
    var lang: String
    var events: [Event]
    var water: Water
    var todo: [Item]
    var shop: [Item]
}

@MainActor
final class WatchStore: NSObject, ObservableObject, WCSessionDelegate {
    @Published var snap: Snapshot?
    @Published var updated: Date?
    private let key = "aurea.watch.snapshot"

    override init() {
        super.init()
        if let s = UserDefaults.standard.string(forKey: key) { apply(json: s) }
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    var en: Bool { snap?.lang == "en" }
    func tr(_ t: String, _ e: String) -> String { en ? e : t }

    /// Özet bugüne ait değilse (iPhone uygulaması bugün açılmadıysa) su sayacı sıfırdan başlar
    var isToday: Bool {
        guard let d = snap?.date else { return false }
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.locale = Locale(identifier: "en_US_POSIX")
        return d == f.string(from: Date())
    }

    private func apply(json: String) {
        guard let data = json.data(using: .utf8), let s = try? JSONDecoder().decode(Snapshot.self, from: data) else { return }
        snap = s
        updated = s.at > 0 ? Date(timeIntervalSince1970: s.at / 1000) : nil
        UserDefaults.standard.set(json, forKey: key)
    }

    func refresh() {
        let s = WCSession.default
        guard s.activationState == .activated else { return }
        if s.isReachable {
            s.sendMessage(["hello": 1], replyHandler: { reply in
                if let j = reply["snap"] as? String, !j.isEmpty { Task { @MainActor in self.apply(json: j) } }
            }, errorHandler: nil)
        }
        if let j = s.receivedApplicationContext["snap"] as? String { apply(json: j) }
    }

    // MARK: işlemler (önce ekranda, sonra iPhone'a)
    func addWater(_ ml: Int) {
        guard var s = snap else { return }
        if !isToday { s.water.total = 0 }
        s.water.total += ml
        snap = s
        send(["type": "water", "ml": ml])
    }
    func toggle(_ list: String, _ id: String) {
        guard var s = snap else { return }
        var done = false
        if list == "todo", let i = s.todo.firstIndex(where: { $0.id == id }) { s.todo[i].done.toggle(); done = s.todo[i].done }
        if list == "shop", let i = s.shop.firstIndex(where: { $0.id == id }) { s.shop[i].done.toggle(); done = s.shop[i].done }
        snap = s
        send(["type": "toggle", "list": list, "id": id, "done": done])
    }
    private func send(_ action: [String: Any]) {
        let s = WCSession.default
        guard s.activationState == .activated else { return }
        let payload: [String: Any] = ["actions": [action]]
        // telefon yakın ve uygulama ulaşılabilir ise hemen; değilse sıraya (telefon uygulaması açılınca işlenir)
        if s.isReachable {
            s.sendMessage(payload, replyHandler: nil) { _ in s.transferUserInfo(payload) }
        } else {
            s.transferUserInfo(payload)
        }
    }

    // MARK: WCSessionDelegate
    nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        Task { @MainActor in self.refresh() }
    }
    nonisolated func session(_ session: WCSession, didReceiveApplicationContext ctx: [String: Any]) {
        if let j = ctx["snap"] as? String { Task { @MainActor in self.apply(json: j) } }
    }
    nonisolated func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        if let j = message["snap"] as? String { Task { @MainActor in self.apply(json: j) } }
    }
    nonisolated func sessionReachabilityDidChange(_ session: WCSession) {
        Task { @MainActor in if session.isReachable { self.refresh() } }
    }
}
