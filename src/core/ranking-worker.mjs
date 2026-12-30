import {parentPort} from 'node:worker_threads';
import {DatabaseSync} from 'node:sqlite';
import {existsSync,openSync,closeSync,writeSync,renameSync,rmSync} from 'node:fs';
import {archiveDirectory} from './archive.mjs';
import {fewestGearChanges} from './sidegrades.mjs';
import {dropGroupKey,dropRankingSearch} from './drop-report.mjs';

const decode=rows=>rows.map(r=>JSON.parse(r.value));
const csvLine=values=>values.map(value=>`"${String(value??'').replace(/"/g,'""')}"`).join(',')+'\r\n';
function selectWhere(p){
  const clauses=['stage = ?'],args=[p.stage||'final'];
  if(p.filter){clauses.push('instr(search, ?) > 0');args.push(String(p.filter).trim().toLowerCase());}
  if(p.group){clauses.push('group_key = ?');args.push(String(p.group));}
  return {sql:clauses.join(' AND '),args};
}
function finalistWhere(p){
  if(p.shortlist)return {sql:"stage='screen' AND seq IN (SELECT seq FROM rankings WHERE stage='screen' ORDER BY dps DESC, seq LIMIT ?)",args:[p.minimum]};
  // The first N and every candidate overlapping the leader's screening interval
  // are retained. Iteration below uses keyset paging, never a full finalist list.
  return {sql:"stage='screen' AND (seq IN (SELECT seq FROM rankings WHERE stage='screen' ORDER BY dps DESC, seq LIMIT ?) OR error IS NULL OR ? IS NULL OR dps + error >= ?)",args:[p.minimum,p.error,p.threshold]};
}
function handle(path,action,p){
  if(action==='archive')return archiveDirectory(path,p.destination);
  if(action!=='append'&&!existsSync(path))throw Error('Saved ranking data is missing. The original native batch reports remain in the local data folder.');
  const db=new DatabaseSync(path);try{
    db.exec('PRAGMA cache_size=-8192; PRAGMA temp_store=FILE;');
    if(action==='append'){
      db.exec(`CREATE TABLE IF NOT EXISTS rankings(seq INTEGER PRIMARY KEY, stage TEXT NOT NULL, name TEXT NOT NULL, dps REAL NOT NULL, error REAL, delta REAL, group_key TEXT NOT NULL, item_key TEXT NOT NULL, search TEXT NOT NULL, value TEXT NOT NULL, UNIQUE(stage,name));
        CREATE INDEX IF NOT EXISTS ranking_dps ON rankings(stage,dps DESC,seq);
        CREATE INDEX IF NOT EXISTS ranking_group ON rankings(stage,group_key,dps DESC,seq);`);
      const insert=db.prepare('INSERT INTO rankings(stage,name,dps,error,delta,group_key,item_key,search,value) VALUES(?,?,?,?,?,?,?,?,?)');
      db.exec('BEGIN');try{for(const row of p.rows){
        if(!Number.isFinite(row.dps))throw Error('A measured setup has no finite DPS.');
        const {items,...lean}=row;insert.run(row.stage,row.name,row.dps,row.error??null,row.delta??null,dropGroupKey(row),JSON.stringify(row.id??row.label??row.name),dropRankingSearch(row),JSON.stringify(lean));
      }db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
      return p.rows.length;
    }
    if(action==='dropScreen'){
      // Never let a preliminary result replace a later measurement.
      const changed=db.prepare(`UPDATE rankings SET stage='early' WHERE stage=?
        AND json_extract(value,'$.clearLoss')=1
        AND seq NOT IN (SELECT seq FROM rankings WHERE stage=? ORDER BY delta DESC,seq LIMIT ?)`).run(p.stage,p.stage,p.minimum);
      return changed.changes;
    }
    if(action==='dropAdvance'){
      const rows=db.prepare("SELECT seq,value FROM rankings WHERE stage=? AND seq>? ORDER BY seq LIMIT 100").all(p.stage,p.after);
      return {rows:decode(rows),after:rows.at(-1)?.seq};
    }
    if(action==='dropFinish'){
      db.exec("UPDATE rankings SET stage='final', value=json_set(value,'$.stage','final') WHERE stage='early'");
      return true;
    }
    if(action==='scoutPage'){
      const after=p.cursor?' AND (dps < ? OR (dps = ? AND seq > ?))':'';
      const args=p.cursor?[p.cursor.dps,p.cursor.dps,p.cursor.seq]:[];
      const rows=db.prepare("SELECT seq,dps,value FROM rankings WHERE stage='scout'"+after+" ORDER BY dps DESC,seq LIMIT ?").all(...args,p.limit);
      const last=rows.at(-1);
      return {rows:decode(rows),cursor:last&&{dps:last.dps,seq:last.seq}};
    }
    if(action==='page'){
      const where=selectWhere(p),limit=Math.max(1,Math.min(100,Math.trunc(Number(p.limit)||25))),offset=Math.max(0,Math.trunc(Number(p.offset)||0));
      const total=db.prepare(`SELECT count(*) AS n FROM rankings WHERE ${where.sql}`).get(...where.args).n;
      return{total,offset,limit,rows:decode(db.prepare(`SELECT value FROM rankings WHERE ${where.sql} ORDER BY dps DESC,seq LIMIT ? OFFSET ?`).all(...where.args,limit,offset))};
    }
    if(action==='find')return decode((p.names||[]).slice(0,100).flatMap(name=>db.prepare('SELECT value FROM rankings WHERE stage=? AND name=?').all(p.stage||'final',String(name))));
    if(action==='sidegrade'){
      const matches=db.prepare('SELECT value FROM rankings WHERE stage=? AND dps>=? ORDER BY dps DESC,seq').iterate(p.stage||'final',p.minimumDps);
      function* rows(){for(const record of matches)yield JSON.parse(record.value);}
      return fewestGearChanges(rows(),p);
    }
    if(action==='finalists'){
      const where=finalistWhere(p);return db.prepare(`SELECT count(*) AS n FROM rankings WHERE ${where.sql}`).get(...where.args).n;
    }
    if(action==='finalistPage'){
      const where=finalistWhere(p),rows=db.prepare(`SELECT seq,value FROM rankings WHERE ${where.sql} AND seq > ? ORDER BY seq LIMIT 100`).all(...where.args,p.after||0);
      return {after:rows.at(-1)?.seq,rows:decode(rows)};
    }
    if(action==='groups'){
      const rows=db.prepare(`WITH slots AS (SELECT *,row_number() OVER(PARTITION BY group_key,item_key ORDER BY delta DESC,seq) AS item_rank FROM rankings WHERE stage=? AND delta IS NOT NULL),
        items AS (SELECT *,row_number() OVER(PARTITION BY group_key ORDER BY delta DESC,seq) AS best_rank FROM slots WHERE item_rank=1)
        SELECT group_key,count(*) AS total,sum(delta>0) AS above,sum(delta>0 AND json_extract(value,'$.uncertain')=1) AS uncertain,max(CASE WHEN best_rank=1 THEN value END) AS best FROM items GROUP BY group_key`).all(p.stage||'final');
      return rows.map(r=>{const best=JSON.parse(r.best),[source,boss]=JSON.parse(r.group_key);return {key:r.group_key,source,boss,name:[source,boss].filter(Boolean).join(' · ')||'Custom loot',total:r.total,above:r.above,uncertain:r.uncertain||0,best};}).sort((a,b)=>b.best.delta-a.best.delta||a.name.localeCompare(b.name));
    }
    if(action==='export'){
      const temp=p.destination+'.simlabs-tmp',fd=openSync(temp,'wx');let success=false;
      try{
        const json=p.kind==='json';
        if(json){const {comparisons,...summary}=p.summary;writeSync(fd,JSON.stringify(summary).slice(0,-1)+',"comparisons":[');}
        else writeSync(fd,csvLine(['Setup','DPS','Confidence half-width','DPS difference','Percent difference','Uncertain']));
        let count=0;
        for(const record of db.prepare('SELECT value FROM rankings WHERE stage=? ORDER BY dps DESC,seq').iterate(p.stage||'final')){
          if(json)writeSync(fd,(count?',':'')+record.value);
          else{const row=JSON.parse(record.value);writeSync(fd,csvLine([row.label??row.name,row.dps,row.error,row.delta,row.deltaPct,row.uncertain]));}
          count++;
        }
        if(json)writeSync(fd,']}');success=true;return count;
      }finally{closeSync(fd);if(success)renameSync(temp,p.destination);else rmSync(temp,{force:true});}
    }
    throw Error('Unknown ranking operation.');
  }finally{db.close();}
}
parentPort.on('message',async({id,path,action,payload})=>{try{parentPort.postMessage({id,value:await handle(path,action,payload)});}catch(error){parentPort.postMessage({id,error:error.message});}});
