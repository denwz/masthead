import ExpoModulesCore
import UserNotifications

struct ArrivalRecord: Record {
  @Field var year: Int = 0
  @Field var month: Int = 0
  @Field var day: Int = 0
  @Field var hour: Int = 0
  @Field var minute: Int = 0
}

final class UnusableDateException: Exception, @unchecked Sendable {
  override var reason: String {
    "The notification's date is not in the phone's calendar"
  }
}

public class SlowpaperNotificationsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SlowpaperNotifications")

    AsyncFunction("schedule") { (identifier: String, line: String, arrival: ArrivalRecord) async throws in
      let time = WallClockTime(
        year: arrival.year, month: arrival.month, day: arrival.day, hour: arrival.hour, minute: arrival.minute)
      guard let components = time.components() else {
        throw UnusableDateException()
      }
      // No title, so iOS prints the app's name. No sound and no badge (spec 011, item 4).
      let content = UNMutableNotificationContent()
      content.body = line
      let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
      try await UNUserNotificationCenter.current().add(
        UNNotificationRequest(identifier: identifier, content: content, trigger: trigger))
    }
  }
}
