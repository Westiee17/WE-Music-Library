import React,{useState} from 'react'
import {sb,CATS,FOLDERS,upload} from './lib'
const Pick=({day,cat,onDay,onCat})=><>
 <select aria-label="Day" value={day} onChange={e=>onDay(+e.target.value)}>{[1,2,3].map(d=><option key={d} value={d}>Day {d}</option>)}</select>
 <select aria-label="Category" value={cat} onChange={e=>onCat(e.target.value)}>{Object.entries(CATS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></>
export default function Admin({songs,reload}){
 const [day,setDay]=useState(1),[cat,setCat]=useState('william'),[msg,setMsg]=useState('')
 const run=async f=>{try{await f();await reload()}catch(e){setMsg('Failed: '+e.message)}}
 const check=({error})=>{if(error)throw error}
 const bulk=e=>{const files=[...e.target.files];e.target.value='';run(async()=>{
  for(const [i,f] of files.entries()){setMsg(`Uploading ${i+1} of ${files.length}`)
   check(await sb.from('songs').insert({title:f.name.replace(/\.[^.]+$/,''),day,category:cat,audio_path:await upload('audio',f),position:songs.length+i}))}
  setMsg('Upload complete')})}
 const edit=(s,v)=>run(async()=>check(await sb.from('songs').update(v).eq('id',s.id)))
 const del=s=>confirm(`Delete ${s.title}?`)&&run(async()=>{check(await sb.from('songs').delete().eq('id',s.id));await sb.storage.from('audio').remove([s.audio_path])})
 return <section><h2>Manage library</h2>
  <p>Download recordings from {FOLDERS.map((u,i)=><a key={u} href={u} target="_blank" rel="noreferrer">Drive folder {i+1} </a>)}, unzip, then choose the files for one day and category.</p>
  <Pick day={day} cat={cat} onDay={setDay} onCat={setCat}/>
  <label>Upload audio <input type="file" accept="audio/*" multiple onChange={bulk}/></label><p role="status">{msg}</p>
  {songs.map(s=><div className="edit" key={s.id}>
   <input aria-label="Title" defaultValue={s.title} onBlur={e=>e.target.value!==s.title&&edit(s,{title:e.target.value})}/>
   <input aria-label="Order" type="number" defaultValue={s.position} onBlur={e=>edit(s,{position:+e.target.value})}/>
   <Pick day={s.day} cat={s.category} onDay={day=>edit(s,{day})} onCat={category=>edit(s,{category})}/>
   <label>Cover <input type="file" accept="image/*" onChange={e=>{const f=e.target.files[0];f&&run(async()=>check(await sb.from('songs').update({cover_path:await upload('covers',f)}).eq('id',s.id)))}}/></label>
   <button onClick={()=>del(s)}>Delete</button></div>)}
 </section>}
