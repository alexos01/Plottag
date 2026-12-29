// Starts a throwaway Postgres on this computer, builds the database from supabase/sql and fills it with 1,000 fake people.
import EP from "embedded-postgres";import pg from "pg";import {createHash} from "node:crypto";import {readFileSync,readdirSync,rmSync} from "node:fs";import {statfsSync} from "node:fs";import {fileURLToPath} from "node:url";
export const SQL=fileURLToPath(new URL("../../supabase/sql",import.meta.url));
export const id=(k,n)=>{const h=createHash("md5").update(k+n).digest("hex");return h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,"$1-$2-$3-$4-$5")};
export async function start(port,upto=99,seed=true){const dir="./data"+port,fr=statfsSync(".");if(fr.bavail*fr.bsize<5e8)throw new Error("not enough free disk space, not starting");rmSync(dir,{recursive:true,force:true});
 const ep=new EP({databaseDir:dir,user:"postgres",password:"local",port,persistent:false,initdbFlags:["--encoding=UTF8","--locale=C"],postgresFlags:["-c","max_connections=60","-c","shared_buffers=128MB","-c","wal_level=minimal","-c","max_wal_senders=0","-c","max_wal_size=80MB","-c","min_wal_size=32MB","-c","fsync=off","-c","synchronous_commit=off","-c","autovacuum=off"],onLog(){},onError(){}});await ep.initialise();await ep.start();
 const db=new pg.Client({host:"127.0.0.1",port,user:"postgres",password:"local",database:"postgres"});await db.connect();db.on("notice",()=>{});
 await db.query(readFileSync("boot.sql","utf8"));for(const f of readdirSync(SQL).sort())if(+f.slice(0,2)<=upto)try{await db.query(readFileSync(SQL+"/"+f,"utf8"))}catch(e){throw new Error(f+": "+e.message)}
 if(seed)await db.query(readFileSync("seed.sql","utf8"));
 return {db,ep,stop:async()=>{await db.end();await ep.stop()}}}
