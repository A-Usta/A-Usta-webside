/* Private order tracking. The database, not this button, authorizes participants. */
(function () {
  'use strict';
  if (window.AUSTA_SERVICE_TRACKING) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const button = (text, run) => { const n = el('button', text); n.type = 'button'; n.addEventListener('click', run); return n; };
  const valid = p => p && typeof p.latitude === 'number' && typeof p.longitude === 'number' && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Math.abs(p.latitude)<=90 && Math.abs(p.longitude)<=180;
  const stageNames = {accepted:'Sifariş qəbul edildi',en_route:'Yoldadır',arrived:'Ünvana çatdı',service_started:'Xidmət davam edir'};
  let active, sdkPromise;
  function sdk() {
    if (window.L?.map) return Promise.resolve(window.L);
    if (!sdkPromise) sdkPromise = new Promise((resolve,reject)=>{
      if (!document.querySelector('link[data-austa-map-sdk]')) {
        const css=el('link'); css.rel='stylesheet'; css.href='assets/vendor/leaflet-1.9.4/leaflet.css'; css.dataset.austaMapSdk='leaflet'; document.head.append(css);
      }
      const script=el('script'); script.src='assets/vendor/leaflet-1.9.4/leaflet.js';
      script.onload=()=>window.L?.map?resolve(window.L):reject(Error('Xəritə açılmadı.'));
      script.onerror=()=>{script.remove();reject(Error('Xəritə açılmadı.'));}; document.head.append(script);
    }).catch(e=>{sdkPromise=null;throw e;});
    return sdkPromise;
  }
  async function rpc(s, action='read', pos) {
    const args={p_order_id:s.id,p_action:action};
    if (pos) Object.assign(args,{p_latitude:pos.latitude,p_longitude:pos.longitude,p_accuracy:pos.accuracy});
    const {data,error}=await s.client.rpc('austa_service_tracking',args);
    if(error) throw error;
    return data;
  }
  function applySnapshot(s, state, elapsed=0) {
    for(const timer of s.pointTimers||[])clearTimeout(timer);
    s.pointTimers=[];
    if(state){
      state={...state};
      for(const role of ['customer','provider']){
        if(!state[role])continue;
        const ttl=Math.min(90000,Number(state[role].fresh_for_ms))-elapsed;
        if(!(ttl>0)){state[role]=null;continue;}
        s.pointTimers.push(setTimeout(()=>{if(active===s&&s.state){render(s,{...s.state,[role]:null});}},ttl));
      }
    }
    render(s,state);
  }
  function destroyMap(s) {
    s.tileAbort?.abort(); s.map?.remove(); s.map=null; s.layer=null; s.tileAbort=null;
    s.canvas.replaceChildren();
  }
  function render(s, state) {
    if (active!==s) return;
    s.state=state;
    const customer=valid(state?.customer)?state.customer:null, provider=valid(state?.provider)?state.provider:null;
    const pickup=valid(state?.pickup)?state.pickup:null;
    s.status.textContent=state?(stageNames[state.stage]||'Aktiv sifariş'):'Canlı məkan yüklənmədi.';
    s.customer.textContent=customer?'Müştəri · canlı məkan':pickup?'Müştəri · sifariş ünvanı (canlı deyil)':'Müştəri · məkan paylaşılmayıb';
    s.provider.textContent=provider?'Təminatçı · canlı məkan':'Təminatçı · məkan paylaşılmayıb';
    const target=state?.role==='provider'?(customer||pickup):provider;
    s.directions.hidden=!target;
    if(target) s.directions.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(target.latitude+','+target.longitude);
    else s.directions.removeAttribute('href');
    s.stage.hidden=!(state?.role==='provider'&&state.status==='accepted'&&['accepted','en_route'].includes(state.stage));
    s.stage.textContent=state?.stage==='en_route'?'Ünvana çatdım':'Yola çıxdım';
    s.share.disabled=!state&&!s.sharing;
    s.share.textContent=s.sharing?'Məkan paylaşımını dayandır':'Canlı məkanımı paylaş';
    if (!s.map) return;
    s.layer.clearLayers();
    const points=[];
    for(const [point,name,color] of [[customer||pickup,customer?'Müştəri':'Sifariş ünvanı','#176244'],[provider,'Təminatçı','#2563eb']]){
      if(!point)continue;
      const ll=[point.latitude,point.longitude]; points.push(ll);
      s.L.circleMarker(ll,{radius:9,color:'#fff',weight:2,fillColor:color,fillOpacity:1}).bindTooltip(el('span',name),{permanent:true,direction:'top'}).addTo(s.layer);
    }
    if(points.length===2)s.L.polyline(points,{color:'#2563eb',weight:3,dashArray:'6 8',opacity:.8}).addTo(s.layer);
    s.canvas.hidden=!points.length;
    s.mapNote.textContent=points.length===2?'Kəsik xətt düzxətli istiqamətdir, yol marşrutu deyil.':points.length?'Xəritədə mövcud məkan göstərilir.':'Hələ xəritədə göstəriləcək məkan yoxdur.';
    if(points.length){
      s.map.invalidateSize({pan:false});
      if(!s.centered||points.some(p=>!s.map.getBounds().contains(p))){
        if(points.length===1)s.map.setView(points[0],15,{animate:false});
        else s.map.fitBounds(points,{padding:[35,35],maxZoom:15,animate:false});
        s.centered=true;
      }
    }
  }
  async function initMap(s) {
    try {
      const L=await sdk(); if(active!==s)return; s.L=L;
      s.map=L.map(s.canvas,{zoomControl:true,attributionControl:true}).setView([40.4093,49.8671],12);
      s.layer=L.layerGroup().addTo(s.map);
      const D=window.AUSTA_MAP_DATA;
      if(D?.configured()){
        s.tileAbort=new AbortController();
        const tiles=L.tileLayer(D.tileTemplate(),{maxZoom:18,updateWhenIdle:true,keepBuffer:0,attribution:'© OpenStreetMap contributors · Geoapify'});
        tiles.createTile=function(coords,done){
          const img=el('img'),ctrl=new AbortController(),abort=()=>ctrl.abort();
          s.tileAbort.signal.addEventListener('abort',abort,{once:true});
          img._stop=()=>{ctrl.abort();s.tileAbort?.signal.removeEventListener('abort',abort);};
          D.loadTile(this.getTileUrl(coords),img,(error,tile)=>{s.tileAbort?.signal.removeEventListener('abort',abort);done(error,tile);},ctrl.signal,(()=>{const b=s.map.getBounds();return [b.getSouth(),b.getWest(),b.getNorth(),b.getEast()];})());
          return img;
        };
        tiles.on('tileunload',e=>e.tile._stop?.());
        tiles.on('tileerror',()=>{if(active===s)s.mapError.textContent='Xəritə fonu yüklənmədi. Məkan statusları və naviqasiya əlçatandır.';});
        // No default-city tile requests: wait for a real authorized point.
        s.tiles=tiles;
      } else s.mapError.textContent='Xəritə fonu konfiqurasiyası əlçatan deyil.';
      render(s,s.state);
      if((valid(s.state?.customer)||valid(s.state?.provider)||valid(s.state?.pickup))&&s.tiles)s.tiles.addTo(s.map);
    }catch{if(active===s)s.mapError.textContent='Xəritə açıla bilmədi. Naviqasiya keçidindən istifadə edin.';}
  }
  function getLocation(){
    return new Promise((resolve,reject)=>{
      if(!navigator.geolocation)return reject(Error('GPS dəstəklənmir.'));
      navigator.geolocation.getCurrentPosition(p=>{
        const c=p.coords;if(!valid(c)||!Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>10000||Date.now()-p.timestamp>30000)return reject(Error('Aktual GPS alınmadı.'));
        resolve({latitude:c.latitude,longitude:c.longitude,accuracy:c.accuracy});
      },reject,{enableHighAccuracy:true,maximumAge:0,timeout:10000});
    });
  }
  function stop(s){
    s.sharing=false; s.generation++;
    const previous=s.inflight;
    // Serialize revocation after any in-flight update. No queued publish may follow it.
    if(s.stopPending)return s.stopPending;
    s.stopPending=Promise.resolve(previous).catch(()=>{}).then(()=>rpc(s,'stop')).catch(()=>{}).finally(()=>{s.stopPending=null;});
    return s.stopPending;
  }
  function close(){
    const s=active;if(!s)return;active=null;clearTimeout(s.timer);for(const timer of s.pointTimers||[])clearTimeout(timer);
    if(s.sharing||s.inflight||s.hadShare)void stop(s);
    s.auth?.unsubscribe();destroyMap(s);s.dialog.close();s.dialog.remove();s.trigger?.focus();
  }
  async function tick(s){
    if(active!==s||s.inflight)return;
    const revision=s.generation;
    s.inflight=(async()=>{
      try{
        let pos;
        if(s.sharing){
          try{pos=await getLocation();}catch{
            if(active!==s||revision!==s.generation)return;
            s.sharing=false;s.gps.textContent='GPS icazəsi verilmədi və ya aktual məkan alınmadı. Paylaşım dayandırıldı.';
            await rpc(s,'stop').catch(()=>{});
          }
        }
        if(active!==s||revision!==s.generation)return;
        const sent=Date.now();
        const state=await rpc(s,s.sharing&&pos?'share':'read',s.sharing?pos:undefined);
        if(active!==s||revision!==s.generation)return;
        if(s.sharing&&pos){s.hadShare=true;s.gps.textContent='Canlı məkanınız yalnız sifariş iştirakçısına paylaşılır.';}
        applySnapshot(s,state,Date.now()-sent);
        if(s.map&&s.tiles&&!s.map.hasLayer(s.tiles)&&(valid(state.customer)||valid(state.provider)||valid(state.pickup)))s.tiles.addTo(s.map);
      }catch(e){
        if(active!==s||revision!==s.generation)return;
        if(e?.code==='42501'){s.sharing=false;clearTimeout(s.timer);s.generation++;}
        applySnapshot(s,null);s.gps.textContent=e?.code==='42501'?'Sifariş aktiv deyil və ya məkan icazəniz yoxdur.':'Canlı məkan əlçatan deyil. Yenidən yoxlanılır.';
      }
    })();
    await s.inflight;
    s.inflight=null;
    if(active===s&&revision===s.generation)s.timer=setTimeout(()=>void tick(s),12000);
  }
  function open(id,trigger){
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||!window.AUSTA_SUPABASE)return;
    close();
    const dialog=el('dialog',null,'austa-tracking-dialog');dialog.setAttribute('aria-label','Canlı sifariş xəritəsi');
    const s={id,trigger,dialog,client:window.AUSTA_SUPABASE,sharing:false,generation:0};active=s;
    const header=el('div',null,'austa-tracking-head');header.append(el('h2','Canlı sifariş xəritəsi'),button('Bağla',close));
    s.status=el('p','Sifariş yoxlanılır…');s.status.setAttribute('role','status');
    s.canvas=el('div',null,'austa-tracking-map');s.canvas.hidden=true;
    s.mapNote=el('small');s.mapError=el('p');s.customer=el('p');s.provider=el('p');s.gps=el('p');s.gps.setAttribute('role','status');
    s.share=button('Canlı məkanımı paylaş',async()=>{
      if(s.sharing){s.share.disabled=true;await stop(s);if(active!==s)return;s.gps.textContent='Məkan paylaşımı dayandırıldı.';render(s,s.state?{...s.state,[s.state.role]:null}:null);clearTimeout(s.timer);void tick(s);}
      else if(s.state&&!s.stopPending){s.sharing=true;s.hadShare=true;render(s,s.state);clearTimeout(s.timer);void tick(s);}
    });s.share.disabled=true;
    s.stage=button('Yola çıxdım',async()=>{
      if(!s.state)return;s.stage.disabled=true;
      try{const r=await s.client.rpc('austa_set_my_service_order_stage',{p_order_id:s.id,p_stage:s.state.stage==='en_route'?'arrived':'en_route'});if(r.error)throw r.error;clearTimeout(s.timer);void tick(s);}catch{s.gps.textContent='Mərhələ yenilənmədi. Təkrar cəhd edin.';}finally{s.stage.disabled=false;}
    });s.stage.hidden=true;
    s.directions=el('a','Google Maps-də yol marşrutu ↗');s.directions.target='_blank';s.directions.rel='noopener noreferrer';s.directions.hidden=true;
    dialog.append(header,s.status,s.canvas,s.mapNote,s.mapError,s.customer,s.provider,s.stage,s.share,s.gps,el('small','GPS yalnız bu pəncərə açıq olduqda paylaşılır. Bağladıqda və ya sifariş bitdikdə paylaşım dayanır. Google Maps keçidini seçsəniz, təyinat koordinatı həmin xidmətə göndərilir.'),s.directions);
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});document.body.append(dialog);dialog.showModal();
    s.auth=s.client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')queueMicrotask(close);}).data.subscription;
    void tick(s);void initMap(s);
  }
  document.addEventListener('click',event=>{const trigger=event.target.closest('[data-austa-track-order]');if(trigger){event.preventDefault();open(trigger.dataset.austaTrackOrder,trigger);}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
  window.addEventListener('pagehide',close);
  window.AUSTA_SERVICE_TRACKING=Object.freeze({open,close});
})();
