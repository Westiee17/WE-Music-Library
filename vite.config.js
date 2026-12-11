import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {VitePWA} from 'vite-plugin-pwa'
export default defineConfig({plugins:[react(),VitePWA({registerType:'autoUpdate',includeAssets:['180.png'],
manifest:{name:'WilliamEst Music Library',short_name:'WilliamEst',display:'standalone',start_url:'/',theme_color:'#0a1030',background_color:'#0a1030',
icons:[{src:'192.png',sizes:'192x192',type:'image/png'},{src:'512.png',sizes:'512x512',type:'image/png'}]}})]})
