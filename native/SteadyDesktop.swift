import AppKit
import WebKit
import UserNotifications
import UniformTypeIdentifiers

@MainActor private final class TaskClock: NSView {
 var session: [String:Any] = [:]
 var command: (String)->Void = { _ in }
 override var mouseDownCanMoveWindow: Bool { true }
 override func acceptsFirstMouse(for event:NSEvent?) -> Bool { true }
 override func mouseDown(with event:NSEvent) { window?.performDrag(with:event) }
 override func menu(for event:NSEvent) -> NSMenu? {
  let menu=NSMenu()
  for (title,action) in [(session["running"] as? Bool == true ? "Pause" : "Resume","toggle"),("Reset","reset"),("Finish & reflect","finish"),("End timer","end")] {
   let item=menu.addItem(withTitle:title,action:#selector(choose(_:)),keyEquivalent:""); item.target=self; item.representedObject=action
  }
  return menu
 }
 @objc private func choose(_ item:NSMenuItem) { if let action=item.representedObject as? String { command(action) } }
 override func draw(_ dirtyRect:NSRect) {
  let running=session["running"] as? Bool == true
  let remaining=max(0,running ? (session["endAt"] as? Double ?? 0)-Date().timeIntervalSince1970*1000 : session["remaining"] as? Double ?? 0)
  let fraction=min(1,remaining/max(1,session["total"] as? Double ?? session["remaining"] as? Double ?? 1))
  let face=NSBezierPath(ovalIn:bounds.insetBy(dx:4,dy:4))
  NSColor(calibratedWhite:0.12,alpha:0.93).setFill(); face.fill()
  NSColor.darkGray.setStroke(); face.lineWidth=3; face.stroke()
  let arc=NSBezierPath(); arc.appendArc(withCenter:NSPoint(x:bounds.midX,y:bounds.midY),radius:bounds.width/2-4,startAngle:90,endAngle:90-360*fraction,clockwise:true)
  if fraction>0 { NSColor.systemMint.setStroke(); arc.lineWidth=3; arc.stroke() }
  let seconds=Int(ceil(remaining/1000))
  let label=NSAttributedString(string:String(format:"%02d:%02d",seconds/60,seconds%60),attributes:[.foregroundColor:NSColor.white,.font:NSFont.monospacedDigitSystemFont(ofSize:17,weight:.medium)])
  let size=label.size(); label.draw(at:NSPoint(x:bounds.midX-size.width/2,y:bounds.midY-size.height/2))
 }
}
@MainActor final class DesktopDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, UNUserNotificationCenterDelegate {
 private let clockFace=TaskClock()
 private var clockPanel:NSPanel?
 private var clockRefresh:Timer?
 func updateTaskClock(_ value:Any) {
  guard let session=value as? [String:Any],session["taskId"] is String else {
   clockPanel?.orderOut(nil); clockRefresh?.invalidate(); clockRefresh=nil; return
  }
  if clockPanel == nil {
   let panel=NSPanel(contentRect:NSRect(x:0,y:0,width:86,height:86),styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
   panel.level = .floating; panel.collectionBehavior=[.canJoinAllSpaces,.fullScreenAuxiliary]
   panel.hidesOnDeactivate=false; panel.backgroundColor = .clear; panel.isOpaque=false
   panel.isMovableByWindowBackground=true; panel.contentView=clockFace
   clockFace.toolTip="Drag to move. Right-click for timer controls."
   clockFace.command={ [weak self] action in
    guard let self else{return}
    if action=="finish" { window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps:true) }
    sendToPage("steadyClockAction",action)
   }
   clockPanel=panel
  }
  clockFace.session=session; clockFace.needsDisplay=true
  if let panel=clockPanel,!panel.isVisible {
   if let frame=(window.screen ?? NSScreen.main)?.visibleFrame { panel.setFrameTopLeftPoint(NSPoint(x:frame.maxX-96,y:frame.maxY-10)) }
   panel.orderFrontRegardless()
  }
  if clockRefresh==nil { clockRefresh=Timer.scheduledTimer(withTimeInterval:0.5,repeats:true){[weak self] _ in Task{@MainActor in self?.clockFace.needsDisplay=true}} }
 }
 private var pageReady=false
 private var pendingReminder:String?
 func deliverReminder() {
  guard pageReady,let id=pendingReminder else{return}
  pendingReminder=nil;sendToPage("steadyOpenReminder",id)
 }
 let salahReminders=TaskReminders(prayer:true)
 private var azanPreview:NSSound?
 let reminders=TaskReminders()
 let backups=LocalBackups()
 var window: NSWindow!; var web: WKWebView!; var launcher: Process?; var loaded=false
 func applicationDidFinishLaunching(_ note: Notification) {
  UNUserNotificationCenter.current().delegate=self
  for id in ["local.steady.focus.custom","local.steady.focus"] { for app in NSRunningApplication.runningApplications(withBundleIdentifier:id) { app.terminate() } }
  NSApp.setActivationPolicy(.regular)
  let menu=NSMenu(); let appItem=NSMenuItem(); menu.addItem(appItem); let appMenu=NSMenu(); appItem.submenu=appMenu
  appMenu.addItem(withTitle:"About Steady",action:#selector(about),keyEquivalent:""); appMenu.addItem(.separator()); appMenu.addItem(withTitle:"Quit Steady",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
  let fileItem=NSMenuItem(title:"File",action:nil,keyEquivalent:""); menu.addItem(fileItem); let fileMenu=NSMenu(title:"File"); fileItem.submenu=fileMenu
  fileMenu.addItem(withTitle:"Import browser backup…",action:#selector(importBackup),keyEquivalent:"o")
  let enableItem=fileMenu.addItem(withTitle:"Enable task notifications…",action:#selector(enableReminders),keyEquivalent:"");enableItem.target=self
  let disableItem=fileMenu.addItem(withTitle:"Disable task notifications",action:#selector(disableReminders),keyEquivalent:"");disableItem.target=self
  let editItem=NSMenuItem(title:"Edit",action:nil,keyEquivalent:""); menu.addItem(editItem); let edit=NSMenu(title:"Edit"); editItem.submenu=edit
  for (name,action,key) in [("Undo","undo:","z"),("Cut","cut:","x"),("Copy","copy:","c"),("Paste","paste:","v"),("Select All","selectAll:","a")] { edit.addItem(withTitle:name,action:Selector(action),keyEquivalent:key) }
  for item in [appMenu.items.first,fileMenu.items.first,fileMenu.items.last].compactMap({$0}) { item.target=self }
  NSApp.mainMenu=menu
  let config=WKWebViewConfiguration(); config.websiteDataStore = .default()
  config.userContentController.add(self,name:"saveFile")
  config.userContentController.add(self,name:"taskReminders")
  for name in ["automaticBackup","backupControl","notificationStatus","taskClock","pageReady","salahReminders","enableSalah","previewAzan","saveBinaryFile"]{config.userContentController.add(self,name:name)}
  config.userContentController.add(self,name:"enableReminders")
  config.userContentController.add(self,name:"disableReminders")
  config.userContentController.add(self,name:"testReminders")
  config.userContentController.addUserScript(WKUserScript(source:"document.documentElement.classList.add('native-desktop');",injectionTime:.atDocumentEnd,forMainFrameOnly:true))
  web=WKWebView(frame:.zero,configuration:config); web.navigationDelegate=self; web.uiDelegate=self
  window=NSWindow(contentRect:NSRect(x:0,y:0,width:1180,height:800),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
  window.title="Steady"; window.minSize=NSSize(width:760,height:560); web.frame=NSRect(x:0,y:0,width:1180,height:778);web.autoresizingMask=[.width,.height];window.contentView=web; window.center(); window.makeKeyAndOrderFront(nil); window.isReleasedWhenClosed=false
  NSApp.activate(ignoringOtherApps:true)
  web.loadHTMLString("<body style='background:#283c43;color:#eee;font:18px -apple-system;padding:60px'><h1>Steady</h1><p>Opening your personal space…</p></body>",baseURL:nil)
  NSWorkspace.shared.notificationCenter.addObserver(self,selector:#selector(refreshAfterWake),name:NSWorkspace.didWakeNotification,object:nil)
  NotificationCenter.default.addObserver(self,selector:#selector(refreshAfterWake),name:NSNotification.Name.NSSystemTimeZoneDidChange,object:nil)
  startServices()
  Task { await monitorServices() }
  Task { await connect() }
 }
 func startServices() {
  guard launcher?.isRunning != true else { return }
  if let script=Bundle.main.resourceURL?.appendingPathComponent("runtime/start-local.sh").path,FileManager.default.fileExists(atPath:script) {
   let p=Process();p.executableURL=URL(fileURLWithPath:"/bin/bash");p.arguments=[script];p.environment=ProcessInfo.processInfo.environment.merging(["PATH":"/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"]){_,v in v};p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice;try? p.run();launcher=p
  }
 }
 func monitorServices() async {
  while !Task.isCancelled {
   try? await Task.sleep(for:.seconds(8))
   for endpoint in ["http://127.0.0.1:4173/", "http://127.0.0.1:4176/api/focus", "http://127.0.0.1:11434/api/tags"] {
    do { var request=URLRequest(url:URL(string:endpoint)!);request.timeoutInterval=2;let (_,response)=try await URLSession.shared.data(for:request);if (response as? HTTPURLResponse)?.statusCode != 200 { startServices();break } }
    catch { startServices();break }
   }
  }
 }
 func webView(_ webView:WKWebView,didStartProvisionalNavigation navigation:WKNavigation!){pageReady=false}
 func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){window.title="Steady"}
 func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){window.title="Steady: "+error.localizedDescription}
 func connect() async {
  for _ in 0..<40 {
   do { var req=URLRequest(url:URL(string:"http://127.0.0.1:4173/")!);req.timeoutInterval=2;let (_,response)=try await URLSession.shared.data(for:req);if (response as? HTTPURLResponse)?.statusCode==200 { web.load(URLRequest(url:URL(string:"http://127.0.0.1:4173/")!));loaded=true;return } } catch {}
   try? await Task.sleep(for:.seconds(1))
  }
  web.loadHTMLString("<body style='background:#283c43;color:#eee;font:18px -apple-system;padding:60px'><h1>Could not open Steady</h1><p>Keep the steady and work folders beside this app’s outputs folder. Run Start Steady.command, then reopen the app.</p></body>",baseURL:nil)
 }
 func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool { window.makeKeyAndOrderFront(nil);return true }
 func sendToPage(_ callback:String,_ value:Any){guard let data=try? JSONSerialization.data(withJSONObject:[value]),let text=String(data:data,encoding:.utf8)else{return};web.evaluateJavaScript("window."+callback+"?.("+text+"[0])",completionHandler:nil)}
 @objc func refreshAfterWake(){web.evaluateJavaScript("window.steadyRefreshReminders?.()",completionHandler:nil)}
 func applicationDidBecomeActive(_ notification:Notification){if loaded{refreshAfterWake()}}
 func notificationStatus(){Task{let center=UNUserNotificationCenter.current(),settings=await center.notificationSettings(),pending=await center.pendingNotificationRequests();let names:[UNAuthorizationStatus:String]=[.notDetermined:"Permission not requested",.denied:"Blocked in macOS settings",.authorized:"Allowed by macOS",.provisional:"Quiet delivery"]
  sendToPage("steadyNotificationStatus",["permission":names[settings.authorizationStatus] ?? "Unknown permission","enabled":reminders.enabled,"pending":pending.filter{$0.identifier.hasPrefix("steady.task.")}.count,"error":reminders.lastError])}}
 @objc func enableReminders(){Task{do{let allowed=try await reminders.enable();let message=allowed ? "Task reminders enabled. Saved future tasks will notify you at their start time." : "Notifications are blocked. Allow Steady in System Settings → Notifications.";let json=String(data:try JSONSerialization.data(withJSONObject:[message]),encoding:.utf8)!;web.evaluateJavaScript("window.steadyReminderStatus("+json+"[0]);window.steadySyncReminders();",completionHandler:nil)}catch{showError("Could not enable notifications: "+error.localizedDescription)}}}
 func testReminders(){Task{let center=UNUserNotificationCenter.current();let settings=await center.notificationSettings();guard reminders.enabled && settings.authorizationStatus == .authorized else{showError("Enable notifications first, then allow Steady in macOS notification settings.");return};let content=UNMutableNotificationContent();content.title="Steady reminders are working";content.body="Your saved task reminders will appear like this.";content.sound = .default;do{try await center.add(UNNotificationRequest(identifier:"steady.test",content:content,trigger:UNTimeIntervalNotificationTrigger(timeInterval:3,repeats:false)))}catch{showError(error.localizedDescription)}}}
 @objc func disableReminders(){reminders.disable();web.evaluateJavaScript("window.steadyReminderStatus('Task reminders disabled.');",completionHandler:nil)}
 nonisolated func userNotificationCenter(_ center:UNUserNotificationCenter,willPresent notification:UNNotification,withCompletionHandler completionHandler:@escaping(UNNotificationPresentationOptions)->Void){completionHandler([.banner,.sound,.list])}
 nonisolated func userNotificationCenter(_ center:UNUserNotificationCenter,didReceive response:UNNotificationResponse,withCompletionHandler completionHandler:@escaping()->Void){
  let taskID=response.notification.request.content.userInfo["taskID"] as? String ?? (response.notification.request.content.userInfo["prayerID"] as? String).map { "salah/"+$0 }
  let action=response.actionIdentifier
  Task{@MainActor in
   if action != UNNotificationDismissActionIdentifier {
    if taskID?.hasPrefix("salah/") == true { self.azanPreview?.stop() }
    self.window?.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
    if let taskID {self.pendingReminder=taskID;self.deliverReminder()}
   }
   completionHandler()
  }
 }
 @objc func about() { let a=NSAlert();a.messageText="Steady for Mac";a.informativeText="Your local planning and learning space. Native Mac window with the Steady interface rendered by WebKit. Browser records can be brought in using File → Import browser backup. The app saves its own records on this Mac.";a.runModal() }
 @objc func importBackup() {
  guard loaded else {return};let panel=NSOpenPanel();panel.allowedContentTypes=[.json];panel.allowsMultipleSelection=false
  panel.beginSheetModal(for:window){ [weak self] response in
   guard response == .OK,let url=panel.url,let self else{return}
   do { let data=try Data(contentsOf:url);guard data.count<=10*1024*1024,let text=String(data:data,encoding:.utf8) else{throw CocoaError(.fileReadCorruptFile)};let encoded=String(data:try JSONSerialization.data(withJSONObject:[text]),encoding:.utf8)!;self.web.evaluateJavaScript("window.steadyRestoreText("+encoded+"[0])",completionHandler:nil) }catch{self.showError("The backup could not be read.")}
  }
 }
 func showError(_ text:String){let a=NSAlert();a.messageText=text;a.beginSheetModal(for:window)}
 func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage){
  guard message.frameInfo.isMainFrame,message.frameInfo.securityOrigin.host=="127.0.0.1",message.frameInfo.securityOrigin.port==4173 else{return}
  if message.name=="enableSalah" {
   Task {do{let allowed=try await salahReminders.enable();sendToPage("steadySalahPermission",allowed)}catch{showError(error.localizedDescription)}};return
  }
  if message.name=="previewAzan" {
   if azanPreview?.isPlaying == true {azanPreview?.stop();return}
   if let url=Bundle.main.url(forResource:"SteadyAzan",withExtension:"wav"){azanPreview=NSSound(contentsOf:url,byReference:false);azanPreview?.play()};return
  }
  if message.name=="salahReminders" {
   if let body=message.body as? [String:Any],let enabled=body["enabled"] as? Bool,let items=body["items"],let data=try? JSONSerialization.data(withJSONObject:items),data.count<50000,let reminders=try? JSONDecoder().decode([PlannedReminder].self,from:data){
    UserDefaults.standard.set(enabled,forKey:"salahRemindersEnabled");salahReminders.update(reminders)
   };return
  }
  if message.name=="pageReady"{pageReady=true;deliverReminder();return}
  if message.name=="taskClock"{updateTaskClock(message.body);return}
  if message.name=="notificationStatus"{notificationStatus();return}
  if message.name=="automaticBackup"{if let body=message.body as? [String:Any],let content=body["content"] as? String {do{try backups.save(content,force:body["force"] as? Bool ?? false)}catch{sendToPage("steadyBackupError","Automatic backup failed. Export a backup from Administrator.")}};return}
  if message.name=="backupControl"{if let body=message.body as? [String:String]{do{if body["action"]=="restore",let name=body["name"]{sendToPage("steadyRestoreText",try backups.read(name))}else if body["action"]=="delete",let name=body["name"]{try backups.delete(name);sendToPage("steadyBackupList",["items":try backups.list()])}else{sendToPage("steadyBackupList",["items":try backups.list()])}}catch{sendToPage("steadyBackupList",["error":"Could not read local backups.","items":[]] as [String:Any])}};return}
  if message.name=="disableReminders"{disableReminders();return}
  if message.name=="testReminders"{testReminders();return}
  if message.name=="enableReminders"{enableReminders();return}
  if message.name=="taskReminders"{if let data=try? JSONSerialization.data(withJSONObject:message.body),data.count<50000,let items=try? JSONDecoder().decode([PlannedReminder].self,from:data){reminders.update(items)};return}
  if message.name=="saveBinaryFile"{
   guard let body=message.body as? [String:String],let name=body["name"],let b64=body["base64"],let data=Data(base64Encoded:b64) else{return}
   let panel=NSSavePanel();panel.nameFieldStringValue=URL(fileURLWithPath:name).lastPathComponent
   panel.beginSheetModal(for:window){[weak self] response in guard response == .OK,let url=panel.url else{return};do{try data.write(to:url,options:.atomic);NSWorkspace.shared.open(url)}catch{self?.showError("The file could not be saved.")}}
   return
  }
  guard let body=message.body as? [String:String],let name=body["name"],let content=body["content"] else{return}
  let panel=NSSavePanel();panel.nameFieldStringValue=URL(fileURLWithPath:name).lastPathComponent
  panel.beginSheetModal(for:window){[weak self] response in guard response == .OK,let url=panel.url else{return};do{try content.write(to:url,atomically:true,encoding:.utf8)}catch{self?.showError("The file could not be saved.")}}
 }
 func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
  guard let url=navigationAction.request.url else{decisionHandler(.cancel);return}
  if url.scheme=="about" || (url.host=="127.0.0.1" && url.port==4173){decisionHandler(.allow)}else{if ["https","http"].contains(url.scheme ?? ""){NSWorkspace.shared.open(url)};decisionHandler(.cancel)}
 }
 func webView(_ webView:WKWebView,createWebViewWith configuration:WKWebViewConfiguration,for navigationAction:WKNavigationAction,windowFeatures:WKWindowFeatures)->WKWebView?{if let url=navigationAction.request.url,["https","http"].contains(url.scheme ?? ""){NSWorkspace.shared.open(url)};return nil}
 func webView(_ webView:WKWebView,runJavaScriptAlertPanelWithMessage message:String,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping()->Void){let a=NSAlert();a.messageText=message;a.beginSheetModal(for:window){_ in completionHandler()}}
 func webView(_ webView:WKWebView,runJavaScriptConfirmPanelWithMessage message:String,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping(Bool)->Void){let a=NSAlert();a.messageText=message;a.addButton(withTitle:"Continue");a.addButton(withTitle:"Cancel");a.beginSheetModal(for:window){r in completionHandler(r == .alertFirstButtonReturn)}}
 func webView(_ webView:WKWebView,runOpenPanelWith parameters:WKOpenPanelParameters,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping([URL]?)->Void){let p=NSOpenPanel();p.allowedContentTypes=[.json];p.beginSheetModal(for:window){r in completionHandler(r == .OK ? p.urls:nil)}}
}
@main struct SteadyDesktop { static func main(){let app=NSApplication.shared;let delegate=DesktopDelegate();app.delegate=delegate;withExtendedLifetime(delegate){app.run()}} }
