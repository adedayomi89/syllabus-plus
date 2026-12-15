// Only bundled into the Android/Windows apps. Shows an "Update" banner on Android when a newer GitHub release exists.
// (The Windows app updates itself through electron-updater, so this does nothing there.)
(()=>{const C=window.Capacitor,A=window.APP_CONFIG||{};
 if(!(C&&C.isNativePlatform&&C.isNativePlatform())||!A.repo||!A.version)return;
 const newer=(a,b)=>{const x=a.split(".").map(Number),y=b.split(".").map(Number);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return(x[i]||0)>(y[i]||0);return false};
 const toast=(msg,label,fn)=>{const s=document.createElement("style");s.textContent=".ntoast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483647;display:flex;gap:12px;align-items:center;background:#111;color:#fff;padding:12px 14px 12px 20px;border-radius:99px;font:15px system-ui,sans-serif;max-width:92vw;box-shadow:0 10px 30px #0006}.ntoast button{border:0;border-radius:99px;padding:8px 16px;background:#fbbf24;color:#222;font:700 14px system-ui,sans-serif;cursor:pointer}.ntoast .x{background:none;color:#fff;font-size:20px;padding:4px 10px}";document.head.appendChild(s);
  const t=document.createElement("div");t.className="ntoast";t.innerHTML="<span></span><button></button><button class=x aria-label=Dismiss>&times;</button>";t.children[0].textContent=msg;t.children[1].textContent=label;t.children[1].onclick=fn;t.children[2].onclick=()=>t.remove();document.body.appendChild(t)};
 fetch("https://api.github.com/repos/"+A.repo+"/releases/latest").then(r=>r.json()).then(j=>{const n=(j.tag_name||"").replace(/^v/,""),a=(j.assets||[]).find(x=>/\.apk$/i.test(x.name));
  if(n&&a&&newer(n,A.version))toast("Version "+n+" is available.","Update",()=>window.open(a.browser_download_url,"_system"))}).catch(()=>{});
})();
