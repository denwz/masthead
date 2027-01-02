import CoreLocation

/// About where the phone is, asked for only while the app is open. It can be made and handed on anywhere, but everything
/// it does happens on the main queue: iOS answers on the queue where the manager was made.
final class PhonePlace: NSObject, CLLocationManagerDelegate, @unchecked Sendable {
  /// A place found this recently is near enough for the weather.
  private static let recent: TimeInterval = 60 * 60

  private lazy var manager: CLLocationManager = {
    let manager = CLLocationManager()
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyReduced
    return manager
  }()
  private var onPermission: [(CLAuthorizationStatus) -> Void] = []
  private var onPlace: [(Result<CLLocation, Error>) -> Void] = []

  /// Brings up iOS's question if it was never answered. The answer comes from the manager that asked: another one may
  /// not have heard of it yet.
  func askPermission(_ done: @escaping (CLAuthorizationStatus) -> Void) {
    if manager.authorizationStatus != .notDetermined {
      done(manager.authorizationStatus)
      return
    }
    onPermission.append(done)
    manager.requestWhenInUseAuthorization()
  }

  func find(_ done: @escaping (Result<CLLocation, Error>) -> Void) {
    if let last = manager.location, -last.timestamp.timeIntervalSinceNow < Self.recent {
      done(.success(last))
      return
    }
    onPlace.append(done)
    // Each time, in case iOS never answered the one before. One answer serves all who wait.
    manager.requestLocation()
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    // iOS also calls this as the manager is made, before the reader has answered.
    if manager.authorizationStatus == .notDetermined {
      return
    }
    let waiting = onPermission
    onPermission = []
    waiting.forEach { $0(manager.authorizationStatus) }
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    if let place = locations.last {
      answer(.success(place))
    }
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    answer(.failure(error))
  }

  private func answer(_ result: Result<CLLocation, Error>) {
    let waiting = onPlace
    onPlace = []
    waiting.forEach { $0(result) }
  }
}
