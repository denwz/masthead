import ExpoModulesCore
import MetricKit

public class MastheadMetricsModule: Module {
  private static var isCollecting = false

  public func definition() -> ModuleDefinition {
    Name("MastheadMetrics")

    /// Only builds with the diagnostics screen collect readings: App Store builds never call this.
    Function("startCollecting") {
      if !MastheadMetricsModule.isCollecting {
        MastheadMetricsModule.isCollecting = true
        MXMetricManager.shared.add(PayloadStore.subscriber)
      }
    }

    AsyncFunction("readPayloads") { () throws -> [String] in
      try PayloadStore.read()
    }
  }
}
