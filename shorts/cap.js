const {chromium}=require('playwright'),fs=require('fs');
const C=JSON.parse(fs.readFileSync('/tmp/build/caps.json'));
const font=fs.readFileSync('/tmp/s/fonts/saira800.woff2').toString('base64');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [n,c] of Object.entries(C)){
 const st='-webkit-text-stroke:18px #14091c;paint-order:stroke fill;';
 let h='';
 if(c.top)h+=`<div style="position:absolute;left:50px;right:50px;bottom:${1920-385}px;text-align:center;font-size:${c.size||98}px;line-height:.98;${st}">${c.top}</div>`;
 if(c.tag)h+=`<div style="position:absolute;left:60px;top:1560px;font-size:64px;background:#ff8a1f;color:#14091c;padding:4px 26px 8px;transform:skewX(-8deg)">${c.tag}</div>`;
 if(c.score)h+=`<div style="position:absolute;left:0;right:0;top:1530px;text-align:center;font-size:96px;${st}">${c.score}</div>`;
 if(c.split)h+=`<div style="position:absolute;left:0;right:0;top:994px;height:12px;background:#ff8a1f"></div><div style="position:absolute;left:40px;top:880px;font-size:96px;${st}">2D</div><div style="position:absolute;left:40px;top:1580px;font-size:96px;${st}">3D</div>`;
 if(c.end)h+=`<div style="position:absolute;inset:0;background:#14091ccc"></div><div style="position:absolute;left:70px;right:70px;top:640px;text-align:center;font-size:150px;line-height:.98;${st}">${c.end}</div><div style="position:absolute;left:0;right:0;top:1180px;text-align:center;font-size:62px;color:#ffd9a8">${c.sub}</div>`;
 await p.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${font})}body{margin:0;font-family:S;color:#fff;text-transform:uppercase;font-style:italic}b{color:#ffa62b;font-weight:inherit}</style>${h}`);
 await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`/tmp/build/${n}.png`,omitBackground:true});}
await b.close()})();
