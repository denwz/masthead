import SwiftUI
import UIKit

/// Justified, hyphenated paragraph using TextKit, which SwiftUI Text and
/// React Native Text do not expose. Shows what the Expo app gives up.
struct JustifiedText: UIViewRepresentable {
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    let text: String
    let role: TypeRole
    let color: UIColor

    func makeUIView(context: Context) -> UITextView {
        let view = UITextView()
        view.isEditable = false
        view.isScrollEnabled = false
        view.backgroundColor = .clear
        view.textContainerInset = .zero
        view.textContainer.lineFragmentPadding = 0
        view.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return view
    }

    func updateUIView(_ view: UITextView, context: Context) {
        let resolved = resolve(role, at: dynamicTypeSize)
        let paragraph = NSMutableParagraphStyle()
        paragraph.alignment = .justified
        paragraph.hyphenationFactor = 1
        if let lineHeight = resolved.lineHeight {
            paragraph.minimumLineHeight = lineHeight
            paragraph.maximumLineHeight = lineHeight
        }
        view.attributedText = NSAttributedString(
            string: text,
            attributes: [
                .font: resolved.uiFont,
                .foregroundColor: color,
                .paragraphStyle: paragraph,
                .kern: resolved.letterSpacing,
            ]
        )
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UITextView, context: Context) -> CGSize? {
        guard let width = proposal.width, width.isFinite else { return nil }
        let fitted = uiView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
        return CGSize(width: width, height: fitted.height)
    }
}
