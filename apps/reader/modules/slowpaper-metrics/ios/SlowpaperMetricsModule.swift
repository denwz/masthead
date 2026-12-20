import ExpoModulesCore
import MetricKit

public class SlowpaperMetricsModule: Module {
  private static var isCollecting = false

  public func definition() -> ModuleDefinition {
    Name("SlowpaperMetrics")

    /// Only builds with the diagnostics screen collect readings: App Store builds never call this.
    Function("startCollecting") {
      if !SlowpaperMetricsModule.isCollecting {
        SlowpaperMetricsModule.isCollecting = true
        MXMetricManager.shared.add(PayloadStore.subscriber)
      }
    }

    AsyncFunction("readPayloads") { () throws -> [String] in
      try PayloadStore.read()
    }
  }
}
