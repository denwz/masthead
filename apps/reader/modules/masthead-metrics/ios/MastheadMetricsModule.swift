import ExpoModulesCore

public class MastheadMetricsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MastheadMetrics")

    AsyncFunction("readPayloads") { () throws -> [String] in
      try PayloadStore.read()
    }
  }
}
