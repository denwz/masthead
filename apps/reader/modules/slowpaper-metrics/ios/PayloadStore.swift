import Foundation
import MetricKit

/// Keeps the most recent MetricKit payloads in the app's Documents folder. They never leave the phone:
/// testers read them on the diagnostics screen and send a screenshot (ADR 0002, condition 1).
enum PayloadStore {
  static let kept = 14
  static let subscriber = PayloadSubscriber()

  static var folder: URL {
    FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("metrickit", isDirectory: true)
  }

  static func save(_ payload: Data) {
    let manager = FileManager.default
    do {
      try manager.createDirectory(at: folder, withIntermediateDirectories: true)
      let name = "\(Int(Date().timeIntervalSince1970 * 1000))-\(UUID().uuidString).json"
      try payload.write(to: folder.appendingPathComponent(name), options: .atomic)
      for old in try newestFirst().dropFirst(kept) {
        try manager.removeItem(at: old)
      }
    } catch {
      NSLog("SlowpaperMetrics could not keep a MetricKit payload: %@", error.localizedDescription)
    }
  }

  /// The kept payloads' JSON, newest first.
  static func read() throws -> [String] {
    guard FileManager.default.fileExists(atPath: folder.path) else {
      return []
    }
    return try newestFirst().map { try String(contentsOf: $0, encoding: .utf8) }
  }

  private static func newestFirst() throws -> [URL] {
    try FileManager.default
      .contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
      .filter { $0.pathExtension == "json" }
      .sorted { $0.lastPathComponent > $1.lastPathComponent }
  }
}

final class PayloadSubscriber: NSObject, MXMetricManagerSubscriber {
  func didReceive(_ payloads: [MXMetricPayload]) {
    for payload in payloads {
      PayloadStore.save(payload.jsonRepresentation())
    }
  }
}
