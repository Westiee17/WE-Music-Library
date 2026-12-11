import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {createClient} from '@supabase/supabase-js'
import './styles.css'
const sb=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY)
const CATS=['William Solo','Est Solo','WilliamEst Together']
const load=(k,d)=>{try{return JSON.parse(localStorage[k])}catch{return d}}
const dbp=new Promise((ok,no)=>{const r=indexedDB.open('westies',1);r.onupgradeneeded=()=>r.result.createObjectStore('songs',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const idb=async(fn,mode='readonly')=>{const db=await dbp;return new Promise((ok,no)=>{const t=db.transaction('songs',mode),r=fn(t.objectStore('songs'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}
const check=({data,error})=>{if(error)throw error;return data}

function App(){
 const [user,setUser]=useState(),[admin,setAdmin]=useState(false),[tracks,setTracks]=useState([]),[urls,setUrls]=useState({}),[saved,setSaved]=useState({}),
 [favs,setFavs]=useState([]),[lists,setLists]=useState([]),[view,setView]=useState('Home'),[q,setQ]=useState(''),[msg,setMsg]=useState(''),
 [queue,setQueue]=useState([]),[i,setI]=useState(0),[playing,setPlaying]=useState(false),[shuffle,setShuffle]=useState(false),[repeat,setRepeat]=useState('off'),
 [time,setTime]=useState([0,0]),[recent,setRecent]=useState(load('wx-recent',[])),[open,setOpen]=useState(false)
 const audio=useRef(new Audio())
 const all=[...tracks,...Object.values(saved).filter(s=>!tracks.some(t=>t.id===s.id))]
 const find=id=>all.find(t=>t.id===id), now=find(queue[i])
 const run=async f=>{try{await f()}catch(e){setMsg(e.message||'Something went wrong. Try again.')}}

 const refresh=()=>run(async()=>{
  const t=check(await sb.from('tracks').select('*').order('day').order('position').order('title'))
  const paths=t.flatMap(x=>[x.audio_path,x.cover_path]).filter(Boolean)
  if(paths.length)setUrls(Object.fromEntries(check(await sb.storage.from('media').createSignedUrls(paths,43200)).map(u=>[u.path,u.signedUrl])))
  setTracks(t)
  setFavs(check(await sb.from('favourites').select('track_id')).map(f=>f.track_id))
  setLists(check(await sb.from('playlists').select('*')))
  setAdmin(check(await sb.rpc('is_admin')))
 })
 useEffect(()=>{
  const use=s=>{if(s){localStorage['wx-user']=JSON.stringify(s.user.id);setUser(s.user.id)}else setUser(navigator.onLine?null:load('wx-user',null))}
  sb.auth.getSession().then(r=>use(r.data.session))
  const {data}=sb.auth.onAuthStateChange((_,s)=>use(s))
  idb(s=>s.getAll()).then(a=>setSaved(Object.fromEntries(a.map(x=>[x.id,{...x,src:URL.createObjectURL(x.audio),art:x.cover&&URL.createObjectURL(x.cover)}]))))
  addEventListener('online',refresh)
  return()=>{data.subscription.unsubscribe();removeEventListener('online',refresh)}
 },[])
 useEffect(()=>{if(user&&navigator.onLine)refresh()},[user])

 const art=t=>saved[t.id]?.art||urls[t.cover_path]||'/192.png'
 const start=(ids,n)=>{const t=find(ids[n]);if(!t)return
  const src=saved[t.id]?.src||urls[t.audio_path]
  if(!src)return setMsg('Download this song first to play it offline.')
  setQueue(ids);setI(n);audio.current.src=src;audio.current.play().catch(()=>setPlaying(false))
  const r=[t.id,...recent.filter(x=>x!==t.id)].slice(0,12);setRecent(r);localStorage['wx-recent']=JSON.stringify(r)}
 const next=(ended)=>{if(ended&&repeat==='one'){audio.current.currentTime=0;return audio.current.play()}
  let n=shuffle&&queue.length>1?(i+1+Math.floor(Math.random()*(queue.length-1)))%queue.length:i+1
  if(n>=queue.length){if(ended&&repeat==='off')return;n=0}
  start(queue,n)}
 const prev=()=>audio.current.currentTime>3?audio.current.currentTime=0:start(queue,(i-1+queue.length)%queue.length)
 const toggle=()=>playing?audio.current.pause():audio.current.play()
 useEffect(()=>{const a=audio.current
  a.onplay=()=>setPlaying(true);a.onpause=()=>setPlaying(false);a.onended=()=>next(true)
  a.ontimeupdate=a.onloadedmetadata=()=>setTime([a.currentTime,a.duration||0])
  a.onerror=()=>setMsg('This song could not load. Reload the app and try again.')
  if('mediaSession'in navigator&&now){navigator.mediaSession.metadata=new MediaMetadata({title:now.title,artist:now.category,artwork:[{src:art(now)}]})
   Object.entries({play:toggle,pause:toggle,nexttrack:()=>next(),previoustrack:prev}).forEach(([k,f])=>navigator.mediaSession.setActionHandler(k,f))}
 })

 const download=t=>run(async()=>{if(saved[t.id])return
  const get=async p=>{const r=await fetch(urls[p]);if(!r.ok)throw Error('Download failed. Check your connection.');return r.blob()}
  const x={...t,audio:await get(t.audio_path),cover:t.cover_path?await get(t.cover_path):null}
  await idb(s=>s.put(x),'readwrite');navigator.storage?.persist?.()
  setSaved(v=>({...v,[t.id]:{...x,src:URL.createObjectURL(x.audio),art:x.cover&&URL.createObjectURL(x.cover)}}))
  setMsg(`Saved “${t.title}” for offline.`)})
 const remove=id=>run(async()=>{await idb(s=>s.delete(id),'readwrite');setSaved(({[id]:_,...v})=>v)})
 const fav=id=>run(async()=>{const on=favs.includes(id)
  check(await(on?sb.from('favourites').delete().eq('track_id',id):sb.from('favourites').insert({track_id:id})))
  setFavs(on?favs.filter(x=>x!==id):[...favs,id])})
 const setList=(p,ids)=>run(async()=>{check(await sb.from('playlists').update({track_ids:ids}).eq('id',p.id));refresh()})

 const rows=(list,pl)=>list.length?<ul>{list.map((t,n)=><li key={t.id} className={now?.id===t.id?'on':''}>
  <button className="song" onClick={()=>start(list.map(x=>x.id),n)}><img src={art(t)} alt=""/><span>{t.title}<small>Day {t.day}, {t.category}</small></span></button>
  <button aria-label="Favourite" onClick={()=>fav(t.id)}>{favs.includes(t.id)?'♥':'♡'}</button>
  <details><summary aria-label="More">⋯</summary><div>
   <button onClick={()=>{setQueue(v=>[...v,t.id]);setMsg('Added to queue.')}}>Add to queue</button>
   <button onClick={()=>saved[t.id]?remove(t.id):download(t)}>{saved[t.id]?'Remove download':'Download for offline'}</button>
   {urls[t.audio_path]&&<a href={urls[t.audio_path]+'&download='}>Save audio file</a>}
   {lists.map(p=><button key={p.id} onClick={()=>setList(p,[...new Set([...p.track_ids,t.id])])}>Add to {p.name}</button>)}
   {pl&&<button onClick={()=>setList(pl,pl.track_ids.filter(x=>x!==t.id))}>Remove from playlist</button>}
  </div></details></li>)}</ul>:<p>No songs here yet.</p>
 const pick=ids=>ids.map(find).filter(Boolean)

 if(user===undefined)return <p className="login">Loading…</p>
 if(!user)return <div className="login"><h1>WilliamEst Music Library</h1><p>Every Song, Every Moment, Forever WilliamEst.</p>
  <button className="cta" onClick={()=>sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin}})}>Sign in with Google</button></div>

 const day=/^Day (\d)/.exec(view)?.[1]
 return <main>
  <nav>{['Home','Day 1','Day 2','Day 3','Favourites','Playlists','Offline',...(admin?['Admin']:[])].map(v=><button key={v} aria-current={view===v} onClick={()=>{setView(v);setQ('')}}>{v}</button>)}
   <button onClick={async()=>{await idb(s=>s.clear(),'readwrite');localStorage.clear();await sb.auth.signOut();location.reload()}}>Sign out</button></nav>
  <input type="search" placeholder="Search songs" value={q} onChange={e=>setQ(e.target.value)}/>
  {msg&&<p role="status" className="msg" onClick={()=>setMsg('')}>{msg} ✕</p>}
  {q?rows(all.filter(t=>t.title.toLowerCase().includes(q.toLowerCase()))):<>
  {view==='Home'&&<><header><h1>Welcome Home, Westies!</h1><p>WE Reign Together Concert</p>{[1,2,3].map(d=><button key={d} onClick={()=>setView('Day '+d)}>Day {d}</button>)}</header>
   <h2>Recently added</h2>{rows([...all].sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,6))}
   <h2>Recently played</h2>{rows(pick(recent))}<h2>Your favourites</h2>{rows(pick(favs).slice(0,6))}
   <h2>Your playlists</h2>{lists.map(p=><button className="cta" key={p.id} onClick={()=>setView('Playlists')}>{p.name}</button>)}</>}
  {day&&<><h1>WE Reign Together, {view}</h1>{CATS.map(c=><section key={c}><h2>{c}</h2>{rows(all.filter(t=>t.day==day&&t.category===c))}</section>)}</>}
  {view==='Favourites'&&<><h1>Favourites</h1>{rows(pick(favs))}</>}
  {view==='Offline'&&<><h1>Offline Library</h1>{rows(Object.values(saved))}</>}
  {view==='Playlists'&&<><h1>Playlists</h1><form onSubmit={e=>{e.preventDefault();const f=e.target;run(async()=>{check(await sb.from('playlists').insert({name:f.n.value}));f.reset();refresh()})}}><input name="n" required placeholder="Playlist name"/><button className="cta">Create playlist</button></form>
   {lists.map(p=><section key={p.id}><h2>{p.name}</h2><button onClick={async()=>{for(const t of pick(p.track_ids))await download(t)}}>Download playlist</button>
    <button onClick={()=>confirm('Delete this playlist?')&&run(async()=>{check(await sb.from('playlists').delete().eq('id',p.id));refresh()})}>Delete</button>{rows(pick(p.track_ids),p)}</section>)}</>}
  {view==='Admin'&&admin&&<Admin tracks={tracks} refresh={refresh} run={run} setMsg={setMsg}/>}
  </>}
  {now&&<footer>
   {open&&<ol>{queue.map((id,n)=><li key={n}><button className={n===i?'on':''} onClick={()=>start(queue,n)}>{find(id)?.title}</button></li>)}</ol>}
   <div><img src={art(now)} alt=""/><b>{now.title}</b><button onClick={()=>setOpen(!open)}>Queue</button></div>
   <input type="range" aria-label="Progress" max={time[1]} value={time[0]} onChange={e=>audio.current.currentTime=e.target.value}/>
   <div className="ctl"><button aria-pressed={shuffle} onClick={()=>setShuffle(!shuffle)}>Shuffle</button><button aria-label="Previous" onClick={prev}>⏮</button>
    <button className="cta" aria-label="Play or pause" onClick={toggle}>{playing?'⏸':'▶'}</button><button aria-label="Next" onClick={()=>next()}>⏭</button>
    <button aria-pressed={repeat!=='off'} onClick={()=>setRepeat({off:'all',all:'one',one:'off'}[repeat])}>Repeat {repeat}</button></div>
   <input type="range" aria-label="Volume" max="1" step="0.05" defaultValue="1" onChange={e=>audio.current.volume=e.target.value}/>
  </footer>}
 </main>
}

function Fields({t={}}){return <><select name="day" defaultValue={t.day}>{[1,2,3].map(d=><option key={d} value={d}>Day {d}</option>)}</select>
 <select name="category" defaultValue={t.category}>{CATS.map(c=><option key={c}>{c}</option>)}</select></>}
const put=async f=>{const p=crypto.randomUUID()+'.'+f.name.split('.').pop();check(await sb.storage.from('media').upload(p,f,{contentType:f.type}));return p}
function Admin({tracks,refresh,run,setMsg}){
 const [busy,setBusy]=useState(false)
 const save=(e,t)=>{e.preventDefault();const f=e.target;setBusy(true);run(async()=>{
  const cover=f.cover.files[0]?await put(f.cover.files[0]):t?.cover_path
  const base={day:+f.day.value,category:f.category.value,cover_path:cover}
  if(t){check(await sb.from('tracks').update({...base,title:f.t.value,position:+f.pos.value}).eq('id',t.id))
  }else{let n=0;for(const a of f.audio.files){setMsg(`Uploading ${++n} of ${f.audio.files.length}…`)
    check(await sb.from('tracks').insert({...base,title:a.name.replace(/\.\w+$/,''),position:n,audio_path:await put(a)}))}f.reset()}
  setMsg('Saved.');await refresh()}).finally(()=>setBusy(false))}
 const del=t=>confirm(`Delete “${t.title}”?`)&&run(async()=>{check(await sb.from('tracks').delete().eq('id',t.id));check(await sb.storage.from('media').remove([t.audio_path]));await refresh()})
 return <><h1>Manage library</h1><form onSubmit={save}><Fields/><label>Recordings<input type="file" name="audio" accept="audio/*" multiple required/></label>
  <label>Cover art<input type="file" name="cover" accept="image/*"/></label><button className="cta" disabled={busy}>Upload recordings</button></form>
  {tracks.map(t=><form key={t.id} onSubmit={e=>save(e,t)}><input name="t" defaultValue={t.title} required/><input name="pos" type="number" defaultValue={t.position} aria-label="Order"/><Fields t={t}/>
   <input type="file" name="cover" accept="image/*"/><button disabled={busy}>Save</button><button type="button" onClick={()=>del(t)}>Delete</button></form>)}</>
}
createRoot(document.getElementById('root')).render(<App/>)
