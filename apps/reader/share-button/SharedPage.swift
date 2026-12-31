import Foundation

/// A web page shared to Slowpaper, as the app reads it (parseSharedPage in packages/core).
struct SharedPage: Encodable {
  let url: String
  let title: String?
  let summary: String?
  /// Milliseconds since 1970, as JavaScript counts.
  let at: Int

  /// The longest address the app takes (longestAddress in packages/core).
  static let longestAddress = 2048
  /// The app shortens the words itself. This only stops a page from handing over a whole book.
  private static let mostLetters = 1000

  /// Nil for what is not the address of a web page, such as a file.
  init?(address: String, title: String?, summary: String?, at date: Date = Date()) {
    guard let page = URL(string: address), let scheme = page.scheme?.lowercased(),
      scheme == "https" || scheme == "http", page.host?.isEmpty == false,
      address.utf16.count <= Self.longestAddress
    else {
      return nil
    }
    url = address
    self.title = Self.words(title)
    self.summary = Self.words(summary)
    at = Int(date.timeIntervalSince1970 * 1000)
  }

  private static func words(_ given: String?) -> String? {
    let line = (given ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    return line.isEmpty ? nil : String(line.prefix(mostLetters))
  }

  private enum CodingKeys: String, CodingKey {
    case url, title, summary, at
  }

  /// Written out because the app expects a null where there is nothing, and Swift would leave the name out.
  func encode(to encoder: Encoder) throws {
    var fields = encoder.container(keyedBy: CodingKeys.self)
    try fields.encode(url, forKey: .url)
    try fields.encode(title, forKey: .title)
    try fields.encode(summary, forKey: .summary)
    try fields.encode(at, forKey: .at)
  }

  /// A file of its own for each page, so that the app and the share button never write to the same one.
  func save(in storage: URL) throws {
    let folder = storage.appendingPathComponent("Parked", isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let file = folder.appendingPathComponent("\(at)-\(UUID().uuidString).json")
    try JSONEncoder().encode(self).write(to: file, options: .atomic)
  }
}
