// Aurea · Apple Watch
// Çok basit: açılınca menü → Takvim (bugün), Su, Yapılacaklar, Alınacaklar.
// Veriler iPhone'daki Aurea'dan gelir (WatchStore).
import SwiftUI

let aureaAccent = Color(red: 0x7b / 255, green: 0x1e / 255, blue: 0x3a / 255)
let aureaSoft = Color(red: 0xe8 / 255, green: 0xa0 / 255, blue: 0xb4 / 255)

@main
struct AureaWatchApp: App {
    @StateObject private var store = WatchStore()
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            MenuView()
                .environmentObject(store)
                .tint(aureaSoft)
        }
        .onChange(of: phase) { _, p in if p == .active { store.refresh() } }
    }
}

struct MenuView: View {
    @EnvironmentObject var store: WatchStore
    @State private var path: [String] = {
        #if DEBUG
        // yalnızca geliştirme: simülatörde bir ekranı doğrudan açmak için (-AUREA_SCREEN water)
        if let s = UserDefaults.standard.string(forKey: "AUREA_SCREEN") { return [s] }
        #endif
        return []
    }()
    var body: some View {
        NavigationStack(path: $path) {
            List {
                NavigationLink(value: "calendar") { MenuRow(icon: "calendar", title: store.tr("Takvim", "Calendar"), sub: calendarSub) }
                NavigationLink(value: "water") { MenuRow(icon: "drop.fill", title: store.tr("Su", "Water"), sub: waterSub) }
                NavigationLink(value: "todo") { MenuRow(icon: "checklist", title: store.tr("Yapılacaklar", "To-do"), sub: listSub(store.snap?.todo)) }
                NavigationLink(value: "shop") { MenuRow(icon: "cart.fill", title: store.tr("Alınacaklar", "Shopping"), sub: listSub(store.snap?.shop)) }
                if store.snap == nil {
                    Text(store.tr("iPhone'da Aurea'yı bir kez aç; bilgiler buraya gelir.", "Open Aurea on your iPhone once; your info will appear here."))
                        .font(.footnote).foregroundStyle(.secondary)
                        .listRowBackground(Color.clear)
                }
            }
            .navigationTitle("Aurea")
            .navigationDestination(for: String.self) { screen in
                switch screen {
                case "calendar": CalendarView()
                case "water": WaterView()
                default: ListView(kind: screen)
                }
            }
        }
    }
    private var calendarSub: String {
        guard let s = store.snap, store.isToday else { return "" }
        return s.events.isEmpty ? store.tr("Bugün boş", "Nothing today") : store.tr("\(s.events.count) kayıt", "\(s.events.count) items")
    }
    private var waterSub: String {
        guard let w = store.snap?.water else { return "" }
        return "\(store.isToday ? w.total : 0) / \(w.goal) ml"
    }
    private func listSub(_ l: [Snapshot.Item]?) -> String {
        guard let l else { return "" }
        let open = l.filter { !$0.done }.count
        return open == 0 ? store.tr("Hepsi tamam", "All done") : store.tr("\(open) madde", "\(open) left")
    }
}

struct MenuRow: View {
    let icon: String, title: String, sub: String
    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: icon).font(.title3).foregroundStyle(aureaSoft).frame(width: 28)
            VStack(alignment: .leading, spacing: 1) {
                Text(title).font(.headline)
                if !sub.isEmpty { Text(sub).font(.caption2).foregroundStyle(.secondary) }
            }
        }
        .padding(.vertical, 4)
    }
}

// MARK: Takvim — yalnızca bugün
struct CalendarView: View {
    @EnvironmentObject var store: WatchStore
    var body: some View {
        List {
            let events = store.isToday ? (store.snap?.events ?? []) : []
            if events.isEmpty {
                Text(store.tr("Bugün için kayıt yok.", "Nothing for today.")).foregroundStyle(.secondary)
            }
            ForEach(events) { e in
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(e.time.isEmpty ? store.tr("Tüm gün", "All day") : e.time)
                        .font(.caption.monospacedDigit()).foregroundStyle(aureaSoft).frame(minWidth: 40, alignment: .leading)
                    Text(e.title).font(.body).strikethrough(e.done).foregroundStyle(e.done ? .secondary : .primary)
                }
            }
        }
        .navigationTitle(todayTitle)
    }
    private var todayTitle: String {
        let f = DateFormatter(); f.locale = Locale(identifier: store.en ? "en_US" : "tr_TR"); f.setLocalizedDateFormatFromTemplate("d MMM")
        return f.string(from: Date())
    }
}

// MARK: Su — bugün ne kadar içildi + su ekle
struct WaterView: View {
    @EnvironmentObject var store: WatchStore
    var body: some View {
        let w = store.snap?.water
        let total = store.isToday ? (w?.total ?? 0) : 0, goal = max(w?.goal ?? 2000, 1), glass = w?.glass ?? 250
        ScrollView {
            VStack(spacing: 10) {
                Gauge(value: min(Double(total), Double(goal)), in: 0...Double(goal)) {
                    Image(systemName: "drop.fill")
                } currentValueLabel: {
                    Text(total >= 1000 ? String(format: "%.1f L", Double(total) / 1000) : "\(total)").font(.system(.title3, design: .rounded).bold())
                }
                .gaugeStyle(.accessoryCircularCapacity)
                .tint(Color(red: 0.35, green: 0.62, blue: 0.95))
                .scaleEffect(1.5)
                .padding(.vertical, 16)
                Text("\(total) / \(goal) ml").font(.footnote).foregroundStyle(.secondary)
                Button { store.addWater(glass) } label: {
                    Label(store.tr("\(glass) ml ekle", "Add \(glass) ml"), systemImage: "plus")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent).tint(aureaAccent)
                let others = (w?.quick ?? []).filter { $0 != glass }.prefix(2)
                if !others.isEmpty {
                    HStack {
                        ForEach(Array(others), id: \.self) { ml in
                            Button("+\(ml)") { store.addWater(ml) }.buttonStyle(.bordered)
                        }
                    }
                }
                if store.snap == nil {
                    Text(store.tr("Önce iPhone'da Aurea'yı aç.", "Open Aurea on your iPhone first.")).font(.footnote).foregroundStyle(.secondary)
                }
            }
            .padding(.horizontal, 4)
        }
        .navigationTitle(store.tr("Su", "Water"))
    }
}

// MARK: Yapılacaklar / Alınacaklar — düz liste, dokununca işaretle
struct ListView: View {
    @EnvironmentObject var store: WatchStore
    let kind: String
    var body: some View {
        let items = (kind == "todo" ? store.snap?.todo : store.snap?.shop) ?? []
        List {
            if items.isEmpty {
                Text(kind == "todo" ? store.tr("Yapılacak bir şey yok.", "Nothing to do.") : store.tr("Alınacak bir şey yok.", "Nothing to buy."))
                    .foregroundStyle(.secondary)
            }
            ForEach(items) { i in
                Button { store.toggle(kind, i.id) } label: {
                    HStack(spacing: 10) {
                        Image(systemName: i.done ? "checkmark.circle.fill" : "circle")
                            .foregroundStyle(i.done ? aureaSoft : .secondary).font(.title3)
                        Text(i.text).strikethrough(i.done).foregroundStyle(i.done ? .secondary : .primary)
                    }
                }
            }
        }
        .navigationTitle(kind == "todo" ? store.tr("Yapılacaklar", "To-do") : store.tr("Alınacaklar", "Shopping"))
    }
}
