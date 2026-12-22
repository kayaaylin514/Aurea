// Aurea · iPhone uygulaması (Aşama 2A: kabuk)
// Mac uygulaması gibi Aurea sitesini kendi penceresinde açar; tasarım ve işlevler tamamen web'den gelir.
// Bu aşamada arayüz değişikliği yok. Apple Developer üyeliği gerektiren hiçbir özellik (iCloud, App Group…) açık değil.
import SwiftUI

@main
struct AureaApp: App {
    init() { WatchBridge.shared.start() } // Apple Watch bağlantısı

    var body: some Scene {
        WindowGroup {
            AureaWebView(url: AureaSite.url)
                // Çentik / alt çubuk boşlukları sayfanın kendi CSS'inde (env(safe-area-inset-*)).
                // Klavye alanı hariç: klavye açılınca görünüm klavyenin üstüne kadar kısalır, böylece odaklanan alan
                // (açılır pencerelerdeki alanlar dahil) klavyenin arkasında kalmaz; klavye kapanınca eski boyuna döner.
                // iPad: klavye alanı da yok sayılır. Kalem / klavye kısayol çubuğu varken görünüm yanlış kısalıp
                // altta siyah alan kalıyordu; klavyeyi WebKit kendisi yönetir (sayfa visualViewport ile uyum sağlar).
                .ignoresSafeArea(UIDevice.current.userInterfaceIdiom == .pad ? .all : .container)
        }
    }
}

enum AureaSite {
    static let url: URL = {
        #if DEBUG
        // Yalnızca geliştirme sürümünde: simülatörde yerel test sunucusunu açmak için
        // xcrun simctl launch <cihaz> io.github.kayaaylin514.aurea -AUREA_URL http://localhost:8765/
        if let s = UserDefaults.standard.string(forKey: "AUREA_URL"), let u = URL(string: s) { return u }
        #endif
        return URL(string: "https://kayaaylin514.github.io/Aurea/")!
    }()
    static var host: String { url.host! }
}
