/* Directory URLs have real index files. Old bookmarks and storage keys remain valid. */
"use strict";
(() => {
  if(location.host==='127.0.0.1:8776'){
    const edition=document.querySelector('[data-reading-edition]');
    if(edition)edition.prepend('本机阅读版 · ');
    const caption=document.querySelector('.brand-caption');
    if(caption)caption.textContent='本机阅读版';
  }
  const originalBase=document.baseURI;
  const baseElement=document.querySelector('base');
  if(baseElement)baseElement.href=originalBase;
  const root=new URL(document.body.dataset.prefix||'./',originalBase);
  const pages=new Set(['practice','compare','authors','preferences','triage','requests','processing','snapshots','my-data','today','catalog','conferences','explore','workspace','venues','discovery','research','reader','lab','versions','updates','archive','about']);
  function clean(url){
    if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return url;
    let local=url.pathname.slice(root.pathname.length);
    const legacy={research:{'#compare':'compare','#authors':'authors','#profile':'preferences','#profile-settings':'preferences'},workspace:{'#triage':'triage','#citation-requests':'requests','#reading-progress':'processing'},discovery:{'#triage':'triage','#citation-requests':'requests'}};
    const from=local.replace(/(?:\.html|\/)$/,'');const target=legacy[from]?.[url.hash];
    if(target){url.pathname=root.pathname+target+'/';return url;}
    if(local==='index.html')url.pathname=root.pathname;
    else if(local.endsWith('.html')&&(pages.has(local.slice(0,-5))||/^items\/[\w-]+\.html$/.test(local)))url.pathname=root.pathname+local.slice(0,-5)+'/';
    return url;
  }
  const current=clean(new URL(location.href));
  if(current.pathname!==location.pathname&&current.pathname!==location.pathname.replace(/\.html$/,'/')){location.replace(current);return;}
  if(current.href!==location.href)history.replaceState(history.state,'',current);
  function update(a){
    const value=a.getAttribute('href');if(!value)return;
    if(a.hasAttribute('data-page-anchor') && a.hash){
      const here=new URL(location.href);
      here.hash=a.hash;
      if(a.href!==here.href)a.href=here.href;
      return;
    }
    const url=clean(new URL(value,value.startsWith('#')?location.href:originalBase));
    if(a.href!==url.href)a.href=url.href;
  }
  function scan(node){if(node.nodeType!==1)return;if(node.matches('a[href]'))update(node);node.querySelectorAll('a[href]').forEach(update);}
  scan(document.body);
  new MutationObserver(records=>{for(const r of records){if(r.type==='attributes')update(r.target);else r.addedNodes.forEach(scan);}}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
})();
