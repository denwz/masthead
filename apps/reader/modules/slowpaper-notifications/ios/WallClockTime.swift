import Foundation

/// A Gregorian date and time as a clock on the wall shows it, in no timezone.
struct WallClockTime {
  let year: Int
  let month: Int
  let day: Int
  let hour: Int
  let minute: Int

  /// The components iOS matches against the phone's clock when the time comes. They carry no calendar, because
  /// a calendar brings the timezone of this moment with it and iOS then keeps to that one (spec 011, Travel).
  /// Without one iOS reads them in the phone's own calendar, so the date is written in that: 2026 is 2569 on
  /// a phone set to the Buddhist calendar.
  func components(in calendar: Calendar = .current) -> DateComponents? {
    var gregorian = Calendar(identifier: .gregorian)
    gregorian.timeZone = calendar.timeZone
    // Noon, which no clock change skips: only the date is translated.
    guard let noon = gregorian.date(from: DateComponents(year: year, month: month, day: day, hour: 12)) else {
      return nil
    }
    var components = calendar.dateComponents([.year, .month, .day], from: noon)
    components.hour = hour
    components.minute = minute
    return components
  }
}
