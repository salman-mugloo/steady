import SwiftUI
import AppKit

struct FocusSession: Codable, Equatable {
 var taskId: String; var day: String; var title: String
 var remaining: Double; var endAt: Double; var running: Bool; var total: Double? = nil
 var milliseconds: Double { max(0, running ? endAt - Date().timeIntervalSince1970 * 1000 : remaining) }
}
struct Snapshot: Codable { var revision: Int; var timer: FocusSession? }
@MainActor final class FocusModel: ObservableObject {
 @Published var snapshot = Snapshot(revision: 0, timer: nil)
 @Published var connected = false
 @Published var working = false
 @Published var now = Date()
 private var clock: Timer?
 init() {
  clock = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in Task { @MainActor in self?.now = Date(); await self?.refresh() } }
  Task { await refresh() }
 }
 func refresh() async {
  guard !working else { return }; working = true; defer { working = false }
  do { let (data,response) = try await URLSession.shared.data(from: URL(string: "http://127.0.0.1:4176/api/focus")!); guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }; snapshot = try JSONDecoder().decode(Snapshot.self, from: data); connected = true } catch { connected = false }
 }
 func update(_ timer: FocusSession?) async {
  guard connected && !working else { return }; working = true; defer { working = false }
  do {
   var request = URLRequest(url: URL(string: "http://127.0.0.1:4176/api/focus")!); request.httpMethod = "POST"; request.timeoutInterval = 5; request.setValue("application/json", forHTTPHeaderField: "Content-Type")
   // JSONEncoder omits a nil optional; the API needs an explicit null to end a session.
   var body: [String:Any] = ["revision":snapshot.revision, "timer":NSNull()]
   if let timer { body["timer"] = try JSONSerialization.jsonObject(with: JSONEncoder().encode(timer)) }
   request.httpBody = try JSONSerialization.data(withJSONObject: body)
   let (data,response) = try await URLSession.shared.data(for: request)
   guard [200,409].contains((response as? HTTPURLResponse)?.statusCode ?? 0) else { throw URLError(.badServerResponse) }
   snapshot = try JSONDecoder().decode(Snapshot.self, from: data)
  } catch { connected = false }
 }
 func toggle() async {
  guard var t = snapshot.timer else { return }
  t.remaining = t.milliseconds; t.running = !t.running && t.remaining > 0
  if t.running { t.endAt = Date().timeIntervalSince1970 * 1000 + t.remaining }
  await update(t)
 }
 func reset() async {
  guard var t = snapshot.timer else { return }; t.remaining = t.total ?? (t.taskId.hasPrefix("native-") ? 1500000 : t.remaining); t.endAt = 0; t.running = false; await update(t)
 }
 func setDuration(minutes: Int) async {
  guard (1...1440).contains(minutes), var t = snapshot.timer else { return }
  t.total = Double(minutes) * 60000; t.remaining = t.total!; t.endAt = 0; t.running = false
  await update(t)
 }
 func start(minutes: Int) async {
  guard (1...1440).contains(minutes) else { return }
  let duration = Double(minutes) * 60000
  let date = DateFormatter(); date.dateFormat = "yyyy-MM-dd"
  await update(FocusSession(taskId: "native-" + UUID().uuidString, day: date.string(from: Date()), title: "A little progress", remaining: duration, endAt: Date().timeIntervalSince1970 * 1000 + duration, running: true, total:duration))
 }
 func openSteady() { NSWorkspace.shared.openApplication(at:URL(fileURLWithPath:"/Applications/Steady.app"),configuration:NSWorkspace.OpenConfiguration(),completionHandler:nil) }
}
private struct TimerDragArea: NSViewRepresentable {
 final class Handle: NSView {
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
  override func mouseDown(with event: NSEvent) { window?.performDrag(with: event) }
  override func resetCursorRects() { super.resetCursorRects(); addCursorRect(bounds, cursor: .openHand) }
 }
 func makeNSView(context: Context) -> Handle { Handle() }
 func updateNSView(_ view: Handle, context: Context) {}
}
private struct CompactClock: View {
 @ObservedObject var model: FocusModel
 @AppStorage("focusMinutes") private var minutesText = "25"
 var expand: () -> Void
 var body: some View {
  let session = model.snapshot.timer
  let milliseconds = session?.milliseconds ?? Double(Int(minutesText) ?? 25) * 60000
  let seconds = Int(ceil(milliseconds / 1000))
  let total = max(1, session?.total ?? session?.remaining ?? milliseconds)
  ZStack {
   Circle().fill(.ultraThinMaterial)
   Circle().stroke(.secondary.opacity(0.25), lineWidth: 4)
   Circle().trim(from: 0, to: min(1, milliseconds / total))
    .stroke(Color.mint, style: StrokeStyle(lineWidth: 4, lineCap: .round)).rotationEffect(.degrees(-90))
   TimerDragArea().help("Drag the clock to move it")
   Button(action: expand) {
    Text(String(format: "%02d:%02d", seconds / 60, seconds % 60))
     .font(.system(size: 18, weight: .medium, design: .rounded)).monospacedDigit()
   }.buttonStyle(.plain).help("Show timer controls").accessibilityLabel("Show timer controls")
  }.padding(5).frame(width: 94, height: 94)
 }
}
struct FocusView: View {
 var minimize: () -> Void
 @ObservedObject var model: FocusModel
 @AppStorage("focusMinutes") private var minutesText = "25"
 private var chosenMinutes: Int? { guard let n = Int(minutesText), (1...1440).contains(n) else { return nil }; return n }
 var body: some View {
  VStack(spacing:14) {
   HStack {
    HStack { Image(systemName:"mountain.2.fill").foregroundStyle(.mint)
    Text("STEADY FOCUS").font(.system(size:10, weight:.semibold, design:.rounded)).tracking(1.5)
    Spacer() }.overlay(TimerDragArea().help("Drag to move the timer"))
    Button(action: minimize) { Image(systemName:"minus").frame(width:22,height:22) }.buttonStyle(.plain).help("Minimize to circular clock").accessibilityLabel("Minimize to circular clock")
   }.foregroundStyle(.secondary)
   if let t = model.snapshot.timer {
    let seconds = Int(ceil(t.milliseconds / 1000))
    let total = max(1, t.total ?? (t.taskId.hasPrefix("native-") ? 1500000 : t.remaining))
    Text(t.title).font(.system(size:13,weight:.medium)).lineLimit(2)
    ZStack {
     Circle().stroke(.primary.opacity(0.08),lineWidth:6)
     Circle().trim(from:0,to:min(1,t.milliseconds/total)).stroke(Color.mint,style:StrokeStyle(lineWidth:6,lineCap:.round)).rotationEffect(.degrees(-90))
     VStack(spacing:5) {
      Text(String(format:"%02d:%02d",seconds/60,seconds%60)).font(.system(size:38,weight:.light,design:.rounded)).monospacedDigit()
      Text(seconds==0 ? "Time to reflect" : t.running ? "Focusing" : "Paused").font(.system(size:11)).foregroundStyle(.secondary)
     }
    }.frame(width:164,height:164).overlay(TimerDragArea().help("Drag to move the timer")).padding(.vertical,4)
    HStack(spacing:25) {
     Button { Task { await model.reset() } } label: { Image(systemName:"arrow.counterclockwise").frame(width:30,height:30) }.buttonStyle(.plain).help("Reset to the original duration and pause").accessibilityLabel("Reset timer")
     Button { Task { await model.toggle() } } label: { Image(systemName:t.running && seconds > 0 ? "pause.fill":"play.fill").frame(width:32,height:32) }.buttonStyle(.borderedProminent).tint(.teal).disabled(seconds==0).accessibilityLabel(t.running ? "Pause focus":"Resume focus")
     Button { Task { await model.update(nil) } } label: { Image(systemName:"trash").frame(width:30,height:30) }.buttonStyle(.plain).help("Delete timer; your planned task stays unchanged").accessibilityLabel("Delete timer")
    }.disabled(!model.connected || model.working)
    Button("Finish & reflect in Steady ↗") { model.openSteady() }.buttonStyle(.plain).font(.system(size:10)).foregroundStyle(.secondary)
   } else {
    ZStack { Circle().stroke(.primary.opacity(0.08),lineWidth:6); VStack(spacing:6) { Text(chosenMinutes.map { String(format:"%02d:00", $0) } ?? "—:—").font(.system(size:38,weight:.light,design:.rounded)); Text("One thing at a time").font(.system(size:11)).foregroundStyle(.secondary) } }.frame(width:164,height:164).overlay(TimerDragArea().help("Drag to move the timer")).padding(.vertical,8)
    Button("Or choose a task in Steady ↗") { model.openSteady() }.buttonStyle(.plain).font(.system(size:10)).foregroundStyle(.secondary)
   }
   HStack(spacing:8) {
    TextField("Minutes",text:$minutesText).textFieldStyle(.roundedBorder).frame(width:65).multilineTextAlignment(.center).accessibilityLabel("Focus duration in minutes")
    Text("min").font(.system(size:12)).foregroundStyle(.secondary)
    Spacer()
    Button(model.snapshot.timer == nil ? "Start focus" : "Set duration") {
     guard let minutes = chosenMinutes else { return }
     Task { if model.snapshot.timer == nil { await model.start(minutes:minutes) } else { await model.setDuration(minutes:minutes) } }
    }.buttonStyle(.borderedProminent).tint(.teal).disabled(chosenMinutes == nil || !model.connected || model.working)
   }
   if chosenMinutes == nil { Text("Enter 1–1,440 whole minutes.").font(.system(size:10)).foregroundStyle(.orange) }
   else if model.snapshot.timer != nil { Text("Set duration restarts the clock paused.").font(.system(size:10)).foregroundStyle(.secondary) }
   if !model.connected { Text("Connecting to local Steady…").font(.system(size:10)).foregroundStyle(.orange) }
  }.padding(20).frame(width:236).background(.ultraThinMaterial,in:RoundedRectangle(cornerRadius:26)).overlay(RoundedRectangle(cornerRadius:26).stroke(.white.opacity(0.18),lineWidth:1)).padding(8)
 }
}
final class FocusPanel: NSPanel { override var canBecomeKey: Bool { true } }
@MainActor final class AppDelegate: NSObject, NSApplicationDelegate {
 var compact: NSPanel!
 var panel: NSPanel!; var statusItem: NSStatusItem!; var serverProcess: Process?; var menuClock: Timer?
 let model = FocusModel()
 func applicationDidFinishLaunching(_ notification: Notification) {
  // Replace the legacy companion during this upgrade; session state lives in the local service.
  for legacy in NSRunningApplication.runningApplications(withBundleIdentifier:"local.steady.focus") { legacy.terminate() }
  NSApp.setActivationPolicy(.accessory)
  // The companion starts the existing local service; it does not launch a browser.
  if let script = (FileManager.default.fileExists(atPath:Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("runtime/start-local.sh").path) ? Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("runtime/start-local.sh").path : Bundle.main.object(forInfoDictionaryKey:"SteadyStartScript") as? String) {
   let process = Process(); process.executableURL = URL(fileURLWithPath:"/bin/bash"); process.arguments = [script]
   process.environment = ProcessInfo.processInfo.environment.merging(["PATH":"/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"]) { _,new in new }
   process.standardOutput = FileHandle.nullDevice; process.standardError = FileHandle.nullDevice
   try? process.run(); serverProcess = process
  }
  panel = FocusPanel(contentRect:NSRect(x:0,y:0,width:292,height:436),styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
  panel.level = .floating; panel.collectionBehavior = [.canJoinAllSpaces,.fullScreenAuxiliary]; panel.isFloatingPanel = true; panel.hidesOnDeactivate = false
  panel.isOpaque = false; panel.backgroundColor = .clear; panel.hasShadow = true; panel.isMovableByWindowBackground = true
  panel.contentView = NSHostingView(rootView:FocusView(minimize: { [weak self] in self?.showCompact() }, model:model))
  if let frame = NSScreen.main?.visibleFrame { panel.setFrameTopLeftPoint(NSPoint(x:frame.maxX-308,y:frame.maxY-18)) }
  _ = panel.setFrameUsingName("SteadyFloatingTimer")
  panel.setFrameAutosaveName("SteadyFloatingTimer")
  compact = FocusPanel(contentRect:NSRect(x:0,y:0,width:94,height:94),styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
  compact.level = panel.level; compact.collectionBehavior = panel.collectionBehavior
  compact.hidesOnDeactivate = false; compact.isOpaque = false; compact.backgroundColor = .clear
  compact.isMovableByWindowBackground = true
  compact.contentView = NSHostingView(rootView:CompactClock(model:model, expand:{ [weak self] in self?.showTimer() }))
  panel.orderFrontRegardless()
  statusItem = NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
  statusItem.button?.image = NSImage(systemSymbolName:"circle",accessibilityDescription:"Steady Focus")
  let menu = NSMenu(); menu.addItem(withTitle:"Show focus timer",action:#selector(showTimer),keyEquivalent:""); menu.addItem(withTitle:"Show circular clock",action:#selector(showCompact),keyEquivalent:""); menu.addItem(withTitle:"Minimize to menu bar",action:#selector(hideClock),keyEquivalent:""); menu.addItem(withTitle:"Open Steady",action:#selector(openSteady),keyEquivalent:""); menu.addItem(.separator()); menu.addItem(withTitle:"Pause / resume",action:#selector(toggle),keyEquivalent:""); menu.addItem(withTitle:"Reset timer",action:#selector(reset),keyEquivalent:""); menu.addItem(withTitle:"Delete timer",action:#selector(deleteTimer),keyEquivalent:""); menu.addItem(.separator()); menu.addItem(withTitle:"Quit timer",action:#selector(quit),keyEquivalent:"q")
  for item in menu.items { item.target = self }; statusItem.menu = menu
  menuClock = Timer.scheduledTimer(withTimeInterval:1,repeats:true) { [weak self] _ in Task { @MainActor in
   guard let self else { return }
   let session = self.model.snapshot.timer
   let fraction = session.map { min(1, $0.milliseconds / max(1, $0.total ?? $0.remaining)) } ?? 0
   let ring = NSImage(size: NSSize(width:18,height:18), flipped:false) { _ in
    let track = NSBezierPath(ovalIn:NSRect(x:2,y:2,width:14,height:14))
    NSColor.black.withAlphaComponent(0.35).setStroke(); track.lineWidth=2; track.stroke()
    if fraction > 0 {
     let arc=NSBezierPath(); arc.appendArc(withCenter:NSPoint(x:9,y:9),radius:7,startAngle:90,endAngle:90-360*fraction,clockwise:true)
     NSColor.black.setStroke(); arc.lineWidth=2; arc.stroke()
    }
    return true
   }
   ring.isTemplate=true; self.statusItem.button?.image=ring
   self.statusItem.button?.setAccessibilityLabel("Steady Focus")
   if let t = session { let seconds=Int(ceil(t.milliseconds/1000)); self.statusItem.button?.title=String(format:" %02d:%02d",seconds/60,seconds%60) } else { self.statusItem.button?.title="" }
  } }
 }
 @objc func toggle() { Task { await model.toggle() } }
 @objc func reset() { Task { await model.reset() } }
 @objc func deleteTimer() { Task { await model.update(nil) } }
 @objc func showCompact() {
  if panel.isVisible { compact.setFrameTopLeftPoint(NSPoint(x:panel.frame.maxX-94,y:panel.frame.maxY)) }
  panel.orderOut(nil); compact.orderFrontRegardless()
 }
 @objc func hideClock() { compact.orderOut(nil); panel.orderOut(nil) }
 @objc func showTimer() { compact.orderOut(nil); panel.orderFrontRegardless() }
 @objc func openSteady() { model.openSteady() }
 @objc func quit() { NSApp.terminate(nil) }
}
@main struct SteadyFocus {
 static func main() { let app = NSApplication.shared; let delegate = AppDelegate(); app.delegate = delegate; withExtendedLifetime(delegate) { app.run() } }
}
