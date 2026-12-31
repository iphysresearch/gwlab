// WebKit can temporarily reject rapid history updates. Always keep the
// science controls responsive and retry only the latest state for this page.
let retry
export function reflectURL(url,retries=32){
 clearTimeout(retry)
 if(url.href===location.href)return
 try{history.replaceState(null,'',url)}
 catch(e){
  if(e.name!=='SecurityError')throw e
  if(retries>0)retry=setTimeout(()=>reflectURL(url,retries-1),1000)
 }
}
window.addEventListener('pagehide',()=>clearTimeout(retry))
