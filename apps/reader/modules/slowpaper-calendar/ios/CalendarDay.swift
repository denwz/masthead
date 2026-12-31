import Foundation

/// One day on the phone's clock, in the timezone the phone is in now.
struct CalendarDay {
  let start: Date
  let end: Date
  private let calendar: Calendar

  /// Nil when the text is not a date, "YYYY-MM-DD".
  init?(_ date: String, timeZone: TimeZone = .autoupdatingCurrent) {
    let parts = date.split(separator: "-").compactMap { Int($0) }
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = timeZone
    // From noon, which no clock change skips, back to the day's first moment.
    guard parts.count == 3,
      let noon = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 12)),
      let day = calendar.dateInterval(of: .day, for: noon)
    else {
      return nil
    }
    self.calendar = calendar
    start = day.start
    end = day.end
  }

  /// Whether something between these moments is on this day. What ends as the day begins is not.
  func holds(from: Date, to: Date) -> Bool {
    from < end && (to > start || from >= start)
  }

  /// "09:30", or nil for a moment outside the day.
  func clock(_ moment: Date) -> String? {
    guard moment >= start, moment < end else {
      return nil
    }
    let time = calendar.dateComponents([.hour, .minute], from: moment)
    return String(format: "%02d:%02d", time.hour ?? 0, time.minute ?? 0)
  }
}
