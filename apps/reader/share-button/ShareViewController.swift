import OSLog
import UIKit
import UniformTypeIdentifiers

/// The colours and words of the app, compared with it in features/parked/ShareButton.test.ts.
private enum Look {
  static let paper = colour(day: 0xEFEEE8, night: 0x131312)
  static let ink = colour(day: 0x141413, night: 0xEBE8DF)
  static let muted = colour(day: 0x55544E, night: 0xA9A69B)
  static let accent = colour(day: 0x7A1C2A, night: 0xEBA0AA)
  static let shade = UIColor(red: 0, green: 0, blue: 0, alpha: 0.25)

  static let parked = "Parked for your next paper."
  static let failed = "This page couldn’t be parked. Copy its address and paste it in Slowpaper, under Parked pages."
  static let done = "Done"

  static let margin: CGFloat = 20
  static let gap: CGFloat = 8
  static let widest: CGFloat = 560
  static let smallestTarget: CGFloat = 44

  private static func colour(day: Int, night: Int) -> UIColor {
    UIColor { traits in
      let tone = traits.userInterfaceStyle == .dark ? night : day
      return UIColor(
        red: CGFloat(tone >> 16 & 0xFF) / 255, green: CGFloat(tone >> 8 & 0xFF) / 255,
        blue: CGFloat(tone & 0xFF) / 255, alpha: 1)
    }
  }
}

private struct NothingToPark: Error {}

/// The sheet of the share button: it saves the page for the app, says so and closes itself. It asks no question,
/// and never opens the page or the app (docs/specs/021-your-whole-morning.md, step 1).
///
/// iOS puts a share button's view in a white sheet as high as the screen. Info.plist asks for the whole screen instead,
/// where a clear view lets the shared page show. Apple describes that key only for its sibling, the action extension.
final class ShareViewController: UIViewController {
  private static let timeShown: Duration = .seconds(2)
  private static let timeToFade: TimeInterval = 0.2
  private let log = Logger(subsystem: "app.slowpaper.reader.share", category: "Parked")

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .clear
    view.alpha = 0
    addShade()
    Task {
      do {
        let page = try await sharedPage()
        try page.save(in: storage())
        show(Look.parked, about: page.title)
        await closeSoon()
      } catch {
        log.error("A shared page was not parked: \(String(describing: type(of: error)), privacy: .public)")
        show(Look.failed, about: nil)
      }
    }
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    UIView.animate(withDuration: Self.timeToFade) { self.view.alpha = 1 }
  }

  /// Between the card and the shared page. A tap on it closes the sheet, as beside any sheet.
  private func addShade() {
    let shade = UIControl(frame: view.bounds)
    shade.addAction(UIAction { [weak self] _ in self?.close() }, for: .touchUpInside)
    shade.backgroundColor = Look.shade
    shade.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(shade)
  }

  private func storage() throws -> URL {
    guard let group = Bundle.main.object(forInfoDictionaryKey: "SharedStorage") as? String,
      let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
    else {
      throw CocoaError(.fileNoSuchFile)
    }
    return folder
  }

  private func sharedPage() async throws -> SharedPage {
    let items = (extensionContext?.inputItems ?? []).compactMap { $0 as? NSExtensionItem }
    let attachments = items.flatMap { $0.attachments ?? [] }
    if let page = await pageFromSafari(attachments) {
      return page
    }
    for attachment in attachments where attachment.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
      let given = try await attachment.loadItem(forTypeIdentifier: UTType.url.identifier)
      if let address = (given as? NSURL)?.absoluteString,
        let page = SharedPage(address: address, title: nil, summary: nil)
      {
        return page
      }
    }
    throw NothingToPark()
  }

  /// What SharedPage.js read in the page. Nil from other apps, and when Safari didn't run it: the address is left then.
  private func pageFromSafari(_ attachments: [NSItemProvider]) async -> SharedPage? {
    let kind = UTType.propertyList.identifier
    guard let attachment = attachments.first(where: { $0.hasItemConformingToTypeIdentifier(kind) }) else {
      return nil
    }
    do {
      let given = try await attachment.loadItem(forTypeIdentifier: kind) as? NSDictionary
      let read = given?[NSExtensionJavaScriptPreprocessingResultsKey] as? NSDictionary
      guard let address = read?["url"] as? String else {
        return nil
      }
      return SharedPage(address: address, title: read?["title"] as? String, summary: read?["summary"] as? String)
    } catch {
      log.error("Safari's words about the page could not be read")
      return nil
    }
  }

  private func show(_ line: String, about title: String?) {
    let said = text(line, style: .title3, colour: Look.ink, isSerif: true)
    let done = UIButton(type: .system, primaryAction: UIAction(title: Look.done) { [weak self] _ in self?.close() })
    done.tintColor = Look.accent
    done.titleLabel?.font = .preferredFont(forTextStyle: .headline)
    done.titleLabel?.adjustsFontForContentSizeCategory = true
    done.heightAnchor.constraint(greaterThanOrEqualToConstant: Look.smallestTarget).isActive = true

    let column = UIStackView(arrangedSubviews: [said, done])
    if let title {
      column.insertArrangedSubview(text(title, style: .subheadline, colour: Look.muted, lines: 2), at: 1)
    }
    column.axis = .vertical
    column.alignment = .leading
    column.spacing = Look.gap
    column.translatesAutoresizingMaskIntoConstraints = false

    let card = UIView()
    card.backgroundColor = Look.paper
    card.translatesAutoresizingMaskIntoConstraints = false
    card.addSubview(column)
    view.addSubview(card)

    let safe = view.safeAreaLayoutGuide
    let fullWidth = card.widthAnchor.constraint(equalTo: view.widthAnchor)
    fullWidth.priority = .defaultHigh
    NSLayoutConstraint.activate([
      fullWidth,
      card.widthAnchor.constraint(lessThanOrEqualToConstant: Look.widest),
      card.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor),
      card.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      card.bottomAnchor.constraint(equalTo: view.bottomAnchor),
      column.topAnchor.constraint(equalTo: card.topAnchor, constant: Look.margin),
      column.leadingAnchor.constraint(equalTo: card.leadingAnchor, constant: Look.margin),
      column.trailingAnchor.constraint(equalTo: card.trailingAnchor, constant: -Look.margin),
      column.bottomAnchor.constraint(equalTo: safe.bottomAnchor, constant: -Look.gap),
    ])
    UIAccessibility.post(notification: .screenChanged, argument: said)
  }

  private func text(
    _ words: String, style: UIFont.TextStyle, colour: UIColor, isSerif: Bool = false, lines: Int = 0
  ) -> UILabel {
    let label = UILabel()
    label.text = words
    label.textColor = colour
    label.numberOfLines = lines
    let plain = UIFontDescriptor.preferredFontDescriptor(withTextStyle: style)
    label.font = UIFont(descriptor: isSerif ? plain.withDesign(.serif) ?? plain : plain, size: 0)
    label.adjustsFontForContentSizeCategory = true
    return label
  }

  /// With VoiceOver or Switch Control the sheet stays until the reader closes it: two seconds are too short for them.
  private func closeSoon() async {
    if UIAccessibility.isVoiceOverRunning || UIAccessibility.isSwitchControlRunning {
      return
    }
    try? await Task.sleep(for: Self.timeShown)
    close()
  }

  private func close() {
    UIView.animate(withDuration: Self.timeToFade) {
      self.view.alpha = 0
    } completion: { _ in
      self.extensionContext?.completeRequest(returningItems: nil)
    }
  }
}
