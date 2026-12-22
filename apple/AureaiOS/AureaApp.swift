// Aurea · iPhone uygulaması (Aşama 2A: kabuk)
// Mac uygulaması gibi Aurea sitesini kendi penceresinde açar; tasarım ve işlevler tamamen web'den gelir.
// Bu aşamada arayüz değişikliği yok. Apple Developer üyeliği gerektiren hiçbir özellik (iCloud, App Group…) açık değil.
import SwiftUI

@main
struct AureaApp: App {
    var body: some Scene {
        WindowGroup {
            AureaWebView(url: AureaSite.url)
                .ignoresSafeArea()          // çentik/alt çubuk boşlukları sayfanın kendi CSS'inde (env(safe-area-inset-*))
        }
    }
}

enum AureaSite {
    static let url = URL(string: "https://kayaaylin514.github.io/Aurea/")!
    static var host: String { url.host! }
}
