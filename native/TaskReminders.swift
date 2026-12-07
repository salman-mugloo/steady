import Foundation
import UserNotifications

struct PlannedReminder: Decodable {
 let id:String; let title:String; let at:Double; let time:String; let sound:String?; let city:String?
}
@MainActor final class TaskReminders {
 private let prayer:Bool
 private var preferenceKey:String { prayer ? "salahRemindersEnabled" : "taskRemindersEnabled" }
 private var prefix:String { prayer ? "steady.salah." : "steady.task." }
 private let center=UNUserNotificationCenter.current()
 private var latest:[PlannedReminder]=[]
 private var generation=0
 private var processing=false
 private(set) var lastError=""
 init(prayer:Bool=false) {
  self.prayer=prayer
  let open=UNNotificationAction(identifier:"steady.open-task",title:"View task",options:[.foreground])
  let category=UNNotificationCategory(identifier:"steady.task",actions:[open],intentIdentifiers:[],hiddenPreviewsBodyPlaceholder:"A scheduled task is ready to start.",options:[])
  let openSalah=UNNotificationAction(identifier:"steady.open-salah",title:"Update prayer status",options:[.foreground])
  let salah=UNNotificationCategory(identifier:"steady.salah",actions:[openSalah],intentIdentifiers:[],hiddenPreviewsBodyPlaceholder:"It is time for Salah.",options:[])
  center.setNotificationCategories([category,salah])
 }
 var enabled:Bool { UserDefaults.standard.bool(forKey:preferenceKey) }
 func enable() async throws -> Bool {
  let allowed=try await center.requestAuthorization(options:[.alert,.sound])
  UserDefaults.standard.set(allowed,forKey:preferenceKey);update(latest);return allowed
 }
 func disable(){UserDefaults.standard.set(false,forKey:preferenceKey);update(latest)}
 func update(_ items:[PlannedReminder]) {
  latest=items;generation+=1
  guard !processing else{return};processing=true
  Task {
   var processed = -1
   while processed != generation {
    processed=generation
    lastError=""
    let candidates=latest.filter{$0.id.count<=150 && !$0.title.isEmpty && $0.title.count<=200 && $0.time.count<=40 && $0.at.isFinite && $0.at>Date().timeIntervalSince1970*1000}.sorted{$0.at<$1.at}.prefix(prayer ? 25 : 60)
    let pending=await center.pendingNotificationRequests()
    center.removePendingNotificationRequests(withIdentifiers:pending.filter{$0.identifier.hasPrefix(prefix)}.map(\.identifier))
    guard enabled else {continue}
    let settings=await center.notificationSettings()
    guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else{continue}
    for task in candidates {
     guard processed==generation else{break}
     let seconds=task.at/1000-Date().timeIntervalSince1970
     guard seconds>0 else{continue}
     let content=UNMutableNotificationContent();content.title=task.title+" is scheduled to start";content.subtitle=task.time;content.body="Your planned session starts now. Open this notification to view the task.";content.categoryIdentifier="steady.task";content.threadIdentifier="steady.tasks";content.sound = .default;content.userInfo=["taskID":task.id]
     if prayer {
      content.title="Time for "+task.title
      content.subtitle=task.time+" · "+(task.city ?? "Vadodara")
      content.body="It is time for "+task.title+". Open to view Salah and record your prayer."
      content.categoryIdentifier="steady.salah";content.threadIdentifier="steady.salah"
      content.userInfo=["prayerID":task.id]
      content.sound=task.sound == "silent" ? nil : UNNotificationSound(named:UNNotificationSoundName("SteadyAzan.wav"))
     }
     let trigger=UNTimeIntervalNotificationTrigger(timeInterval:max(1,seconds),repeats:false)
     do {try await center.add(UNNotificationRequest(identifier:prefix+task.id,content:content,trigger:trigger))}catch{lastError=error.localizedDescription;NSLog("Could not schedule task reminder: %@",error.localizedDescription)}
    }
   }
   processing=false
  }
 }
}
