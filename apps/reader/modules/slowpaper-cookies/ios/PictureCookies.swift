import ExpoModulesCore
import SDWebImage

/// expo-image accepts every cookie a picture's server sets and sends it back, with no setting to stop it.
/// It downloads through SDWebImage's shared downloader, which asks this modifier about every request that
/// carries no headers of its own, and the app gives none (spec 005, "Private").
public class PictureCookies: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    SDWebImageDownloader.shared.requestModifier = SDWebImageDownloaderRequestModifier { request in
      var cookieless = request
      cookieless.httpShouldHandleCookies = false
      return cookieless
    }
    return true
  }
}
