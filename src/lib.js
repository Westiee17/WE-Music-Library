import {createClient} from '@supabase/supabase-js'
export const sb=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY)
export const CATS={william:'💙 William Solo',est:'❤️ Est Solo',together:'💙❤️ WilliamEst Together'}
export const FOLDERS=['1X5kM9TfvQfHynvPcmZpwA13rHHHxFt7X','1bGdm_0Nemb0maccI1akTYK9FHLzkwpTq','11ydmruA6jCkP41Kqt1BndHi-i3UMcfFO'].map(i=>'https://drive.google.com/drive/folders/'+i)
export const cover=s=>s.cover_path?sb.storage.from('covers').getPublicUrl(s.cover_path).data.publicUrl:'/icon-192.png'
export const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
export const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
export async function upload(bucket,file){
 const path=crypto.randomUUID()+'.'+file.name.split('.').pop()
 const {error}=await sb.storage.from(bucket).upload(path,file)
 if(error)throw error
 return path}
