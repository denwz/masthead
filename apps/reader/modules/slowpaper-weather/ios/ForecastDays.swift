import Foundation

/// The phone's own today and the two days after it, for a forecast of a place that may be in another timezone.
struct ForecastDays {
  let start: Date
  let end: Date
  private let calendar: Calendar

  init(now: Date = Date(), timeZone: TimeZone = .autoupdatingCurrent) {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = timeZone
    self.calendar = calendar
    let today = calendar.startOfDay(for: now)
    // A day elsewhere begins up to half a day before or after ours.
    start = today.addingTimeInterval(-Self.halfDay)
    end = today.addingTimeInterval(6 * Self.halfDay)
  }

  /// "2027-01-02": the date on the phone at noon of a day that began at this moment where the forecast is for.
  func date(ofDayFrom start: Date) -> String {
    let noon = calendar.dateComponents([.year, .month, .day], from: start.addingTimeInterval(Self.halfDay))
    return String(format: "%04d-%02d-%02d", noon.year ?? 0, noon.month ?? 0, noon.day ?? 0)
  }

  private static let halfDay: TimeInterval = 12 * 60 * 60
}
