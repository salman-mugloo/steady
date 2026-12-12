import Foundation

final class LocalBackups {
 private let root:URL
 init(root:URL=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("Steady/Backups",isDirectory:true)){self.root=root}
 private var lastWrite:Date? = nil
 private func files() throws -> [URL] {
  try FileManager.default.createDirectory(at:root,withIntermediateDirectories:true)
  return try FileManager.default.contentsOfDirectory(at:root,includingPropertiesForKeys:[.contentModificationDateKey]).filter{$0.pathExtension=="json"}.sorted{(try? $0.resourceValues(forKeys:[.contentModificationDateKey]).contentModificationDate) ?? .distantPast > (try? $1.resourceValues(forKeys:[.contentModificationDateKey]).contentModificationDate) ?? .distantPast}
 }
 func save(_ content:String,force:Bool) throws {
  guard let data=content.data(using:.utf8),data.count<=10*1024*1024,let value=try JSONSerialization.jsonObject(with:data) as? [String:Any],value["version"] as? Int == 1,value["days"] is [String:Any] else {throw CocoaError(.fileReadCorruptFile)}
  let existing=try files(),now=Date()
  if !force {
   let recent=lastWrite ?? existing.first.flatMap{try? $0.resourceValues(forKeys:[.contentModificationDateKey]).contentModificationDate}
   if let recent,now.timeIntervalSince(recent)<3600{return}
  }
  let stamp=ISO8601DateFormatter().string(from:now).replacingOccurrences(of:":",with:"-")
  let name=stamp+"-"+UUID().uuidString+".json"
  try data.write(to:root.appendingPathComponent(name),options:.atomic);lastWrite=now
  for old in try files().dropFirst(30){try FileManager.default.removeItem(at:old)}
 }
 func list() throws -> [[String:String]] {try files().map{["name":$0.lastPathComponent,"date":String($0.lastPathComponent.prefix(20))]}}
 func read(_ name:String) throws -> String {
  guard let url=try files().first(where:{$0.lastPathComponent==name}) else {throw CocoaError(.fileNoSuchFile)}
  return try String(contentsOf:url,encoding:.utf8)
 }
 func delete(_ name:String) throws {
  guard let url=try files().first(where:{$0.lastPathComponent==name}) else {throw CocoaError(.fileNoSuchFile)}
  try FileManager.default.removeItem(at:url)
 }
}
