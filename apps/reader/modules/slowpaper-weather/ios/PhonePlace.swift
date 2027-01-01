import CoreLocation

/// About where the phone is, asked for once at a time and only while the app is open. Used on the main queue, where iOS
/// gives its answers.
final class PhonePlace: NSObject, CLLocationManagerDelegate {
  /// A place found this recently is near enough for the weather.
  private static let recent: TimeInterval = 60 * 60

  private let manager = CLLocationManager()
  private var onPermission: [() -> Void] = []
  private var onPlace: [(Result<CLLocation, Error>) -> Void] = []

  override init() {
    super.init()
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyReduced
  }

  /// Brings up iOS's question if it was never answered.
  func askPermission(_ done: @escaping () -> Void) {
    if manager.authorizationStatus != .notDetermined {
      done()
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
    waiting.forEach { $0() }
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
