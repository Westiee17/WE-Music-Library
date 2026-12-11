import React,{useEffect,useRef,useState} from 'react'
import {get,set,del,values,clear} from 'idb-keyval'
import {sb,CATS,cover,load,save} from './lib'
import Admin from './Admin'
export default function App({user}){
 const [data,setData]=useState(load('data',{songs:[],favs:[],lists:[]}))
 const [urls,setUrls]=useState({}),[off,setOff]=useState({}),[admin,setAdmin]=useState(false)
 const [view,setView]=useState('home'),[q,setQ]=useState(''),[msg,setMsg]=useState('')
 const [queue,setQueue]=useState([]),[i,setI]=useState(0),[playing,setPlaying]=useState(false)
 const [time,setTime]=useState(0),[dur,setDur]=useState(0),[vol,setVol]=useState(1)
 const [shuffle,setShuffle]=useState(false),[repeat,setRepeat]=useState('off'),[showQ,setShowQ]=useState(false)
 const [recent,setRecent]=useState(load('recent',[]))
 const audio=useRef(new Audio()),base=useRef([])
 const {songs,favs,lists}=data
 const byId=id=>songs.find(s=>s.id===id)||off[id]?.song
 const now=byId(queue[i])
 const reload=async()=>{
  const [s,f,l]=await Promise.all([sb.from('songs').select('*').order('day').order('position'),sb.from('favourites').select('song_id'),sb.from('playlists').select('*,playlist_songs(song_id)')])
  if(s.error||f.error||l.error)return
  const d={songs:s.data,favs:f.data.map(x=>x.song_id),lists:l.data};setData(d);save('data',d)
  if(!d.songs.length)return
  const r=await sb.storage.from('audio').createSignedUrls(d.songs.map(x=>x.audio_path),21600)
  if(r.data)setUrls(Object.fromEntries(r.data.map(x=>[x.path,x.signedUrl])))}
 const loadOff=async()=>setOff(Object.fromEntries((await values()).map(v=>[v.song.id,{song:v.song,url:URL.createObjectURL(v.blob)}])))
 useEffect(()=>{reload();loadOff();sb.rpc('is_admin').then(r=>setAdmin(!!r.data))
  const t=setInterval(reload,18000000);window.addEventListener('online',reload)
  return()=>{clearInterval(t);window.removeEventListener('online',reload);audio.current.pause()}},[])
 const start=(ids,n)=>{
  const s=byId(ids[n]);if(!s)return
  const src=off[s.id]?.url||urls[s.audio_path]
  if(!src)return setMsg('This song isn’t available yet. Download it before going offline.')
  setQueue(ids);setI(n);setMsg('');audio.current.src=src;audio.current.play().catch(()=>setMsg('Tap play to start.'))
  const r=[s.id,...recent.filter(x=>x!==s.id)].slice(0,12);setRecent(r);save('recent',r)
  if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:s.title,artist:CATS[s.category],artwork:[{src:cover(s)}]})}
 const playFrom=(list,n)=>{const ids=list.map(s=>s.id);base.current=ids
  if(shuffle){const first=ids[n];start([first,...ids.filter(x=>x!==first).sort(()=>Math.random()-.5)],0)}else start(ids,n)}
 const step=d=>{let n=i+d;if(n>=queue.length){if(repeat!=='all')return;n=0}start(queue,Math.max(n,0))}
 const toggle=()=>audio.current.paused?audio.current.play():audio.current.pause()
 const flip=()=>{const on=!shuffle;setShuffle(on);if(!now)return
  if(on)setQueue([...queue.slice(0,i+1),...queue.slice(i+1).sort(()=>Math.random()-.5)])
  else{setQueue(base.current);setI(Math.max(base.current.indexOf(now.id),0))}}
 const a=audio.current
 a.onplay=()=>setPlaying(true);a.onpause=()=>setPlaying(false);a.ontimeupdate=()=>setTime(a.currentTime);a.onloadedmetadata=()=>setDur(a.duration)
 a.onended=()=>{if(repeat==='one'){a.currentTime=0;a.play()}else step(1)}
 if('mediaSession' in navigator){const m=navigator.mediaSession;m.setActionHandler('previoustrack',()=>step(-1));m.setActionHandler('nexttrack',()=>step(1))}
 const download=async list=>{try{for(const [n,s] of list.entries()){
   if(await get(s.id))continue
   setMsg(`Downloading ${n+1} of ${list.length}`)
   const r=await sb.storage.from('audio').download(s.audio_path);if(r.error)throw r.error
   await set(s.id,{song:s,blob:r.data});fetch(cover(s),{mode:'no-cors'})}
  await loadOff();setMsg('Saved for offline listening')}catch(e){setMsg('Download failed: '+e.message)}}
 const fav=async id=>{const t=sb.from('favourites');const r=favs.includes(id)?await t.delete().eq('song_id',id):await t.insert({song_id:id});r.error?setMsg('Connect to the internet to change favourites.'):reload()}
 const done=r=>r.error?setMsg(r.error.message):reload()
 const newList=async()=>{const name=prompt('Playlist name');name&&done(await sb.from('playlists').insert({name}))}
 const add=async(pid,sid)=>done(await sb.from('playlist_songs').upsert({playlist_id:pid,song_id:sid}))
 const rows=(list,pid)=>list.length?list.map((s,n)=><div className={'row'+(now?.id===s.id?' on':'')} key={s.id}>
   <button className="song" onClick={()=>playFrom(list,n)}><img src={cover(s)} alt=""/><span>{s.title}<small>Day {s.day} {CATS[s.category]}</small></span></button>
   <button aria-label="Favourite" onClick={()=>fav(s.id)}>{favs.includes(s.id)?'♥':'♡'}</button>
   {off[s.id]?<button aria-label="Remove download" onClick={async()=>{await del(s.id);loadOff()}}>✓</button>:<button aria-label="Download" onClick={()=>download([s])}>⤓</button>}
   {pid?<button aria-label="Remove from playlist" onClick={async()=>done(await sb.from('playlist_songs').delete().match({playlist_id:pid,song_id:s.id}))}>✕</button>
   :<select aria-label="Add to playlist" className="add" value="" onChange={e=>add(e.target.value,s.id)}><option value="">＋</option>{lists.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select>}
  </div>):<p className="empty">No songs here yet.</p>
 const found=ids=>ids.map(byId).filter(Boolean)
 const playlists=()=><><h2>Playlists</h2><button onClick={newList}>New playlist</button>{lists.map(l=>{const ls=found(l.playlist_songs.map(x=>x.song_id));return <details key={l.id}><summary>{l.name} ({ls.length})</summary>
   <button onClick={()=>download(ls)}>Download playlist</button><button onClick={async()=>done(await sb.from('playlists').delete().eq('id',l.id))}>Delete playlist</button>{rows(ls,l.id)}</details>})}</>
 const tabs=[['home','Home'],[1,'Day 1'],[2,'Day 2'],[3,'Day 3'],['fav','Favourites'],['lists','Playlists'],['off','Offline'],...(admin?[['admin','Admin']]:[])]
 const signOut=async()=>{if(!confirm('Sign out and remove downloads from this device?'))return;a.pause();await clear();localStorage.clear();await sb.auth.signOut({scope:'local'});location.reload()}
 return <div className="app"><header><h1>WE Reign Together</h1><button onClick={signOut}>Sign out</button></header>
  <nav>{tabs.map(([k,v])=><button key={k} aria-current={view===k} onClick={()=>{setView(k);setQ('')}}>{v}</button>)}</nav>
  <input className="search" type="search" placeholder="Search songs" value={q} onChange={e=>setQ(e.target.value)}/>
  <p role="status">{msg}</p><main>
  {q?rows(songs.filter(s=>s.title.toLowerCase().includes(q.toLowerCase()))):
   view==='home'?<><div className="banner"><h2>Welcome Home, Westies!</h2><p>Every Song, Every Moment, Forever WilliamEst.</p></div>
    <h2>Recently added</h2>{rows([...songs].sort((x,y)=>y.created_at.localeCompare(x.created_at)).slice(0,6))}
    <h2>Recently played</h2>{rows(found(recent))}<h2>Favourites</h2>{rows(found(favs).slice(0,5))}{playlists()}</>:
   view==='fav'?rows(found(favs)):view==='lists'?playlists():
   view==='off'?<><h2>Offline library</h2>{rows(Object.values(off).map(o=>o.song))}</>:
   view==='admin'?<Admin songs={songs} reload={reload}/>:
   Object.entries(CATS).map(([k,v])=>{const l=songs.filter(s=>s.day===view&&s.category===k);return <section key={k}><h2>{v}</h2>{l.length>0&&<button onClick={()=>download(l)}>Download all</button>}{rows(l)}</section>})}
  </main>
  {now&&<footer>
   {showQ&&<ol>{queue.map((id,n)=><li key={id}><button aria-current={n===i} onClick={()=>start(queue,n)}>{byId(id)?.title}</button></li>)}</ol>}
   <strong>{now.title}</strong>
   <input aria-label="Progress" type="range" max={dur||0} value={time} onChange={e=>a.currentTime=+e.target.value}/>
   <div><button aria-pressed={shuffle} onClick={flip}>Shuffle</button><button aria-label="Previous" onClick={()=>a.currentTime>3?a.currentTime=0:step(-1)}>⏮</button>
    <button className="main" aria-label={playing?'Pause':'Play'} onClick={toggle}>{playing?'❚❚':'▶'}</button><button aria-label="Next" onClick={()=>step(1)}>⏭</button>
    <button onClick={()=>setRepeat({off:'all',all:'one',one:'off'}[repeat])}>Repeat {repeat}</button></div>
   <div><button aria-pressed={showQ} onClick={()=>setShowQ(!showQ)}>Queue</button><input aria-label="Volume" type="range" max="1" step="0.05" value={vol} onChange={e=>{setVol(+e.target.value);a.volume=+e.target.value}}/></div>
  </footer>}
 </div>}
