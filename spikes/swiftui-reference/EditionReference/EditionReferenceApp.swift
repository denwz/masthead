import SwiftUI

@main
struct EditionReferenceApp: App {
    init() {
        BundledFonts.register()
    }

    var body: some Scene {
        WindowGroup {
            ArticleView(story: .lead)
        }
    }
}
