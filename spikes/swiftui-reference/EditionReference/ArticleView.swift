import SwiftUI

/// The same article view as spikes/edition-spike/src/app/article/[id].tsx,
/// built natively for the P4 typography comparison.
struct ArticleView: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.displayScale) private var displayScale
    @State private var justifiesBody = false
    let story: Story

    var body: some View {
        let palette = Palette.forScheme(colorScheme)
        ScrollView {
            VStack(spacing: 0) {
                header(palette)
                figure(palette)
                bodyText(palette)
                comparisonSwitch(palette)
            }
            .frame(maxWidth: .infinity)
            .padding(.bottom, Space.xxl)
        }
        .background(palette.paper.ignoresSafeArea())
    }

    private func header(_ palette: Palette) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(story.paperName)
                .typeRole(.masthead)
                .foregroundStyle(palette.ink)
                .frame(maxWidth: .infinity)
                .padding(.vertical, Space.m)
                .accessibilityAddTraits(.isHeader)
            Rectangle()
                .fill(palette.ink)
                .frame(height: 2 / displayScale)
                .padding(.bottom, Space.xl)
            Text(story.sectionTitle)
                .typeRole(.section)
                .foregroundStyle(palette.accent)
                .padding(.bottom, Space.s)
            Text(story.headline)
                .typeRole(.headline)
                .foregroundStyle(palette.ink)
                .padding(.bottom, Space.m)
                .accessibilityAddTraits(.isHeader)
            Text(story.standfirst)
                .typeRole(.standfirst)
                .foregroundStyle(palette.ink)
                .padding(.bottom, Space.m)
            Text("By \(story.byline), \(Text(story.source).foregroundStyle(palette.accent))")
                .typeRole(.byline)
                .foregroundStyle(palette.muted)
                .padding(.bottom, Space.xl)
        }
        .measure()
    }

    private func figure(_ palette: Palette) -> some View {
        VStack(spacing: 0) {
            AsyncImage(url: story.imageURL) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                palette.imageWash
            }
            .frame(maxWidth: .infinity)
            .aspectRatio(3 / 2, contentMode: .fit)
            .clipped()
            .accessibilityHidden(true)
            Text(story.caption)
                .typeRole(.caption)
                .foregroundStyle(palette.muted)
                .padding(.top, Space.xs)
                .measure()
        }
        .frame(maxWidth: Space.articleMeasure + Space.l * 2)
        .padding(.bottom, Space.xl)
    }

    private func bodyText(_ palette: Palette) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(story.body, id: \.self) { paragraph in
                if justifiesBody {
                    JustifiedText(text: paragraph, role: .body, color: UIColor(palette.ink))
                        .padding(.bottom, Space.l)
                } else {
                    Text(paragraph)
                        .typeRole(.body)
                        .foregroundStyle(palette.ink)
                        .padding(.bottom, Space.l)
                }
            }
        }
        .measure()
    }

    private func comparisonSwitch(_ palette: Palette) -> some View {
        VStack(alignment: .leading, spacing: Space.s) {
            Rectangle()
                .fill(palette.rule)
                .frame(height: 1)
            Toggle(isOn: $justifiesBody) {
                Text("Justify and hyphenate the body text. Native only; the Expo app cannot do this on iOS.")
                    .typeRole(.byline)
                    .foregroundStyle(palette.muted)
            }
            .tint(palette.accent)
        }
        .measure()
    }
}

private struct MeasureModifier: ViewModifier {
    func body(content: Content) -> some View {
        content
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Space.l)
            .frame(maxWidth: Space.articleMeasure)
    }
}

extension View {
    /// The reading measure: full width on phones, at most 620 pt including padding, as in React Native.
    func measure() -> some View {
        modifier(MeasureModifier())
    }
}

#Preview {
    ArticleView(story: .lead)
}
