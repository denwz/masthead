import CoreLocation
import ExpoModulesCore
import WeatherKit

struct ForecastRecord: Record {
  @Field var date: String = ""
  @Field var low: Double = 0
  @Field var high: Double = 0
  @Field var chance: Double = 0
  @Field var falls: String = "rain"
}

struct AnswerRecord: Record {
  @Field var days: [ForecastRecord] = []
  @Field var sources: String = ""
}

struct TownRecord: Record {
  @Field var name: String = ""
  @Field var latitude: Double = 0
  @Field var longitude: Double = 0
}

/// The weather of Apple's WeatherKit for about where the phone is, or for a town the reader chose
/// (docs/specs/021-your-whole-morning.md, step 4). The place goes to Apple alone: it isn't saved, logged or handed to
/// the app's JavaScript.
public class SlowpaperWeatherModule: Module {
  private let place = PhonePlace()

  public func definition() -> ModuleDefinition {
    Name("SlowpaperWeather")

    Function("permission") {
      // A new one each time: one that is kept can still have the old answer just after iOS asked.
      Self.permission(CLLocationManager().authorizationStatus)
    }

    AsyncFunction("askPermission") { (promise: Promise) in
      self.place.askPermission { status in
        promise.resolve(Self.permission(status))
      }
    }.runOnQueue(.main)

    AsyncFunction("forecast") { (latitude: Double?, longitude: Double?) async throws -> AnswerRecord in
      let location: CLLocation
      if let latitude, let longitude {
        location = CLLocation(latitude: latitude, longitude: longitude)
      } else {
        location = try await self.whereThePhoneIs()
      }
      let days = ForecastDays()
      async let asked = WeatherService.shared.weather(
        for: location,
        including: .daily(startDate: days.start, endDate: days.end)
      )
      async let attribution = WeatherService.shared.attribution
      let unit = UnitTemperature(forLocale: .autoupdatingCurrent, usage: .weather)
      let answer = AnswerRecord()
      answer.days = try await asked.map { day in
        let record = ForecastRecord()
        record.date = days.date(ofDayFrom: day.date)
        record.low = day.lowTemperature.converted(to: unit).value
        record.high = day.highTemperature.converted(to: unit).value
        record.chance = day.precipitationChance
        record.falls = Self.falls(day.precipitation)
        return record
      }
      answer.sources = try await attribution.legalPageURL.absoluteString
      return answer
    }

    AsyncFunction("findTown") { (words: String) async throws -> TownRecord? in
      do {
        guard let found = try await CLGeocoder().geocodeAddressString(words).first, let location = found.location else {
          return nil
        }
        let town = TownRecord()
        // With its state or province, which tells two towns of one name apart, and each name once.
        var names: [String] = []
        for case let name? in [found.locality ?? found.name, found.administrativeArea, found.country]
        where !names.contains(name) {
          names.append(name)
        }
        town.name = names.isEmpty ? words : names.joined(separator: ", ")
        town.latitude = location.coordinate.latitude
        town.longitude = location.coordinate.longitude
        return town
      } catch let error as CLError where error.code == .geocodeFoundNoResult {
        return nil
      }
    }
  }

  private static func permission(_ status: CLAuthorizationStatus) -> String {
    switch status {
    case .notDetermined:
      return "notAsked"
    case .authorizedAlways, .authorizedWhenInUse:
      return "allowed"
    default:
      return "refused"
    }
  }

  private func whereThePhoneIs() async throws -> CLLocation {
    try await withCheckedThrowingContinuation { continuation in
      DispatchQueue.main.async { [place] in
        place.find { continuation.resume(with: $0) }
      }
    }
  }

  private static func falls(_ precipitation: Precipitation) -> String {
    switch precipitation {
    case .snow:
      return "snow"
    case .mixed, .sleet:
      return "rainOrSnow"
    default:
      return "rain"
    }
  }
}
