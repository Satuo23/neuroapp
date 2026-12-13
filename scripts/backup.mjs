// Node's SQLite online backup API incorporates committed WAL records.
import { DatabaseSync,backup } from "node:sqlite";
import {mkdir,rename,rm} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {fileURLToPath} from "node:url";
import path from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
const source=path.resolve(process.env.DATA_DIR||path.join(root,"private"),"training.sqlite");
const destination=path.resolve(process.env.NF_BACKUP_DIR||path.join(path.dirname(source),"backups"));
for(const dir of ["assets","credits"]){
  const rel=path.relative(path.join(root,dir),destination);
  if(!rel.startsWith(".."))throw Error("Use a private destination.");
}
process.umask(0o077);
const db=new DatabaseSync(source,{readOnly:true});
const id=new Date().toISOString().replaceAll(":","-")+"-"+randomUUID();
const output=path.join(destination,"neuroforge-"+id+".sqlite");
const partial=output+".partial";
try{
  await mkdir(destination,{recursive:true,mode:0o700});
  await backup(db,partial);
  const check=new DatabaseSync(partial,{readOnly:true});
  try{
    if(check.prepare("PRAGMA integrity_check").get().integrity_check!=="ok"||
      check.prepare("PRAGMA foreign_key_check").all().length)throw Error("Backup verification failed.");
    for(const table of ["users","sessions","prefs"])check.prepare("SELECT count(*) FROM "+table).get();
  }finally{check.close();}
  await rename(partial,output);
  console.log(output);
}finally{db.close();await rm(partial,{force:true});}
