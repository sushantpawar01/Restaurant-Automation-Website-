import {cpSync,writeFileSync} from 'node:fs'
import {execSync} from 'node:child_process'
const env = {...process.env,VITE_API_URL:process.env.VITE_API_URL || 'https://tomato-food-api-kx16.onrender.com'}
for(const dir of ['frontend','admin']){
    execSync(dir==='admin'?'npm run build -- --base=/admin/':'npm run build',{cwd:dir,stdio:'inherit',env})
}
cpSync('frontend/dist','dist',{recursive:true})
cpSync('admin/dist','dist/admin',{recursive:true})
writeFileSync('dist/vercel.json',JSON.stringify({
    framework:null,
    rewrites:[
        ...['/admin','/admin/orders','/admin/list','/admin/add'].map(source=>({source,destination:'/admin/index.html'})),
        ...['/cart','/order','/myorders'].map(source=>({source,destination:'/index.html'}))
    ]
},null,2))
