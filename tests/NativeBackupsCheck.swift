import Foundation
@main struct Check {
 static func main() throws {
  let root=FileManager.default.temporaryDirectory.appendingPathComponent("steady-backups-check-"+UUID().uuidString)
  defer {try? FileManager.default.removeItem(at:root)}
  let backup=LocalBackups(root:root),content="{\"version\":1,\"days\":{}}"
  try backup.save(content,force:false);try backup.save(content,force:false)
  precondition(tryCount(backup)==1)
  for _ in 0..<32 {try backup.save(content,force:true)}
  precondition(tryCount(backup)==30)
  let name=try backup.list()[0]["name"]!
  let restored=try backup.read(name);precondition(restored==content)
  do { _=try backup.read("../../not-a-backup.json");fatalError("Traversal accepted") }catch{}
  print("Native backups: throttling, retention, round-trip and path safety passed")
 }
 static func tryCount(_ b:LocalBackups)->Int{(try? b.list().count) ?? -1}
}
