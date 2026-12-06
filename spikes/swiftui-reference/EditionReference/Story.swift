import Foundation

/// The lead story from spikes/edition-spike/src/edition/SampleEdition.ts (id "w1").
/// Fictional, like everything in the spike.
struct Story {
    let paperName: String
    let sectionTitle: String
    let headline: String
    let standfirst: String
    let byline: String
    let source: String
    let imageURL: URL
    let caption: String
    let body: [String]

    static let lead = Story(
        paperName: "The Morning Ledger",
        sectionTitle: "World & Nation",
        headline: "Coastal towns agree shared plan to hold back rising tides",
        standfirst: "After two winters of flooding, eleven councils along the Varne estuary will pool money for a single sea defence, the first scheme of its kind in the region.",
        byline: "Maren Holt",
        source: "The Harbour Courier",
        imageURL: URL(string: "https://picsum.photos/seed/estuary-wall/1200/800")!,
        caption: "Sandbags along the harbour wall at Kesterby last February. Ida Pell",
        body: [
            "For most of the past decade, each town on the Varne estuary has fought the water alone. Kesterby raised its harbour wall; Ollmouth bought pumps; the smaller villages upstream mostly hoped. On Thursday night the eleven councils signed an agreement to stop doing that.",
            "The plan pools a share of each council's flood budget into a single fund, overseen by a joint board, to build a tidal barrier at the narrowest point of the estuary. Engineers say one barrier protects more homes for less money than eleven separate walls, provided the towns can agree on where it goes and who pays for upkeep.",
            "That second question nearly sank the deal. Ollmouth, which sits closest to the proposed site, argued it would carry the disruption of construction while towns further inland enjoyed the benefit. The compromise gives Ollmouth a lower contribution for the first ten years and a seat on the board with a veto over construction hours.",
            "Residents who spent last winter moving furniture upstairs were cautiously pleased. \"I'll believe it when I see concrete,\" said one shop owner on Kesterby's quay, \"but it's the first time anyone has talked about the river as one thing instead of eleven.\"",
            "The board meets for the first time in January. A public consultation on the barrier's design is expected in the spring, with construction, if approved, starting no earlier than 2028.",
        ]
    )
}
