import ExpoModulesCore
import MetricKit

/// Subscribes to MetricKit at launch, so payloads iOS delivers are kept even if the screen is never opened.
public class MastheadMetricsAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    MXMetricManager.shared.add(PayloadStore.subscriber)
    return true
  }
}
