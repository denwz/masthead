import CoreText
import SwiftUI
import UIKit

/// Mirrors spikes/edition-spike/src/design/Tokens.ts so both apps set the same
/// story with the same faces, sizes, line heights and colours.
struct Palette {
    let paper: Color
    let ink: Color
    let muted: Color
    let rule: Color
    let accent: Color
    let imageWash: Color

    static let day = Palette(
        paper: Color(hex: 0xECEAE3), ink: Color(hex: 0x1C1B19), muted: Color(hex: 0x5E5B53),
        rule: Color(hex: 0xBDB9AE), accent: Color(hex: 0x23395B), imageWash: Color(hex: 0xD9D6CC)
    )
    static let night = Palette(
        paper: Color(hex: 0x1B1B19), ink: Color(hex: 0xE4E0D5), muted: Color(hex: 0x9C978B),
        rule: Color(hex: 0x3B3A36), accent: Color(hex: 0x93AACB), imageWash: Color(hex: 0x2A2A27)
    )

    static func forScheme(_ scheme: ColorScheme) -> Palette {
        scheme == .dark ? .night : .day
    }
}

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }
}

enum Space {
    static let xs: CGFloat = 4
    static let s: CGFloat = 8
    static let m: CGFloat = 12
    static let l: CGFloat = 16
    static let xl: CGFloat = 24
    static let xxl: CGFloat = 36
    static let articleMeasure: CGFloat = 620
}

/// One text role from the React Native article view. maxScale matches
/// maxFontSizeMultiplier there; nil means the role scales without limit.
struct TypeRole {
    let fontName: String
    let size: CGFloat
    let lineHeight: CGFloat?
    let maxScale: CGFloat?
    var letterSpacing: CGFloat = 0

    static let masthead = TypeRole(fontName: "UnifrakturMaguntia", size: 24, lineHeight: nil, maxScale: 1.4)
    static let section = TypeRole(fontName: "LibreFranklin-SemiBold", size: 13, lineHeight: nil, maxScale: nil)
    static let headline = TypeRole(fontName: "Newsreader-Bold", size: 32, lineHeight: 36, maxScale: 1.5, letterSpacing: -0.5)
    static let standfirst = TypeRole(fontName: "Newsreader-Italic", size: 19, lineHeight: 27, maxScale: 2)
    static let byline = TypeRole(fontName: "LibreFranklin-Medium", size: 13, lineHeight: nil, maxScale: nil)
    static let caption = TypeRole(fontName: "SourceSerif4-Italic", size: 12, lineHeight: 16, maxScale: nil)
    static let body = TypeRole(fontName: "SourceSerif4-Regular", size: 17, lineHeight: 28, maxScale: nil)
}

/// React Native's iOS font scale for each Dynamic Type size (RCTFontSizeMultiplier),
/// so text grows exactly as it does in the Expo app.
func reactNativeFontScale(_ size: DynamicTypeSize) -> CGFloat {
    switch size {
    case .xSmall: 0.823
    case .small: 0.882
    case .medium: 0.941
    case .large: 1.0
    case .xLarge: 1.118
    case .xxLarge: 1.235
    case .xxxLarge: 1.353
    case .accessibility1: 1.786
    case .accessibility2: 2.143
    case .accessibility3: 2.643
    case .accessibility4: 3.143
    case .accessibility5: 3.571
    @unknown default: 1.0
    }
}

struct ResolvedType {
    let uiFont: UIFont
    let lineHeight: CGFloat?
    let letterSpacing: CGFloat

    var lineSpacing: CGFloat {
        guard let lineHeight else { return 0 }
        return max(0, lineHeight - uiFont.lineHeight)
    }
}

func resolve(_ role: TypeRole, at dynamicTypeSize: DynamicTypeSize) -> ResolvedType {
    let scale = min(reactNativeFontScale(dynamicTypeSize), role.maxScale ?? .greatestFiniteMagnitude)
    guard let font = UIFont(name: role.fontName, size: role.size * scale) else {
        fatalError("Font \(role.fontName) is not registered; check the Fonts folder.")
    }
    return ResolvedType(uiFont: font, lineHeight: role.lineHeight.map { $0 * scale }, letterSpacing: role.letterSpacing)
}

private struct TypeRoleModifier: ViewModifier {
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    let role: TypeRole

    func body(content: Content) -> some View {
        let resolved = resolve(role, at: dynamicTypeSize)
        content
            .font(Font(resolved.uiFont))
            .lineSpacing(resolved.lineSpacing)
            .tracking(resolved.letterSpacing)
    }
}

extension View {
    func typeRole(_ role: TypeRole) -> some View {
        modifier(TypeRoleModifier(role: role))
    }
}

/// Registers the bundled fonts at launch, the way expo-font does, so the app
/// needs no Info.plist font list.
enum BundledFonts {
    static func register() {
        let urls = Bundle.main.urls(forResourcesWithExtension: "ttf", subdirectory: nil) ?? []
        for url in urls {
            var error: Unmanaged<CFError>?
            if !CTFontManagerRegisterFontsForURL(url as CFURL, .process, &error) {
                let reason = error?.takeRetainedValue().localizedDescription ?? "unknown error"
                fatalError("Could not register \(url.lastPathComponent): \(reason)")
            }
        }
    }
}
