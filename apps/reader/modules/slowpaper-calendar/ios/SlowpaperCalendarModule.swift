import EventKit
import ExpoModulesCore

struct CalendarRecord: Record {
  @Field var id: String = ""
  @Field var title: String = ""
  @Field var account: String = ""
}

struct AppointmentRecord: Record {
  @Field var title: String = ""
  @Field var isAllDay: Bool = false
  @Field var starts: String?
  @Field var ends: String?
}

final class NotADateException: Exception, @unchecked Sendable {
  override var reason: String {
    "The day is not a date"
  }
}

/// iOS has no permission for reading alone, so this file is the promise: it holds no call that writes. It
/// hands over the names of the calendars, and the times and titles of one day (docs/specs/021-your-whole-morning.md,
/// step 2). An entry's status and guests are looked at only to leave out what was cancelled or declined.
public class SlowpaperCalendarModule: Module {
  private let store = EKEventStore()

  public func definition() -> ModuleDefinition {
    Name("SlowpaperCalendar")

    Function("permission") {
      Self.permission()
    }

    AsyncFunction("askPermission") { () async throws -> String in
      if #available(iOS 17.0, *) {
        _ = try await self.store.requestFullAccessToEvents()
      } else {
        _ = try await self.store.requestAccess(to: .event)
      }
      // A store from before the answer keeps on finding nothing.
      self.store.reset()
      return Self.permission()
    }

    Function("calendars") { () -> [CalendarRecord] in
      self.store.calendars(for: .event).map { calendar in
        let record = CalendarRecord()
        record.id = calendar.calendarIdentifier
        record.title = calendar.title
        record.account = calendar.source?.title ?? ""
        return record
      }
    }

    Function("appointments") { (date: String, leftOut: [String]) throws -> [AppointmentRecord] in
      guard let day = CalendarDay(date) else {
        throw NotADateException()
      }
      let shown = self.store.calendars(for: .event).filter { !leftOut.contains($0.calendarIdentifier) }
      // iOS takes an empty list for all calendars.
      if shown.isEmpty {
        return []
      }
      let that = self.store.predicateForEvents(withStart: day.start, end: day.end, calendars: shown)
      return self.store.events(matching: that)
        .filter { $0.status != .canceled && !Self.isDeclined($0) && day.holds(from: $0.startDate, to: $0.endDate) }
        .map { event in
          let record = AppointmentRecord()
          record.title = event.title ?? ""
          record.isAllDay = event.isAllDay
          record.starts = event.isAllDay ? nil : day.clock(event.startDate)
          record.ends = event.isAllDay ? nil : day.clock(event.endDate)
          return record
        }
    }
  }

  private static func permission() -> String {
    let status = EKEventStore.authorizationStatus(for: .event)
    if status == .notDetermined {
      return "notAsked"
    }
    if #available(iOS 17.0, *) {
      return status == .fullAccess ? "allowed" : "refused"
    }
    return status == .authorized ? "allowed" : "refused"
  }

  private static func isDeclined(_ event: EKEvent) -> Bool {
    event.attendees?.contains { $0.isCurrentUser && $0.participantStatus == .declined } ?? false
  }
}
