import { useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet'
import L from 'leaflet'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})
const pulseIcon = color => L.divIcon({
  className: 'pulse-marker-wrap',
  html: `<span class="pulse-marker" style="--pin:${color}"><span class="pulse-ring"></span><span class="pulse-dot"></span></span>`,
  iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -16],
})
const MYSURU = [12.2958, 76.6394]
const CATS = ['Garbage & Sanitation','Road & Potholes','Street Lighting','Water Supply','Public Safety','Stray Animals','Other']
const CAT_META = {
  'Garbage & Sanitation': { color:'#059669', bg:'#d1fae5', path:'M4 7h16M9 7V5h6v2m-8 0 1 13h8l1-13M10 11v6M14 11v6' },
  'Road & Potholes': { color:'#b45309', bg:'#fef3c7', path:'M5 20 9 4M19 20 15 4M12 17v-2m0-3V9m0-3V4' },
  'Street Lighting': { color:'#d97706', bg:'#fef9c3', path:'M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.2-1 2.1h-5c0-.9-.3-1.6-1-2.1A6 6 0 0 1 12 3Z' },
  'Water Supply': { color:'#0284c7', bg:'#e0f2fe', path:'M12 3s6 6.6 6 11a6 6 0 1 1-12 0c0-4.4 6-11 6-11Z' },
  'Public Safety': { color:'#dc2626', bg:'#fee2e2', path:'M12 3 5 5v6c0 4.5 3 8.4 7 10 4-1.6 7-5.5 7-10V5l-7-2Zm0 6v4m0 3h.01' },
  'Stray Animals': { color:'#7c3aed', bg:'#ede9fe', path:'M7 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM4.5 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm15 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 12c3 0 5.5 2.4 5.5 5 0 1.7-1.3 3-3 3-1 0-1.5-.4-2.5-.4S10.5 20 9.5 20c-1.7 0-3-1.3-3-3 0-2.6 2.5-5 5.5-5Z' },
  'Other': { color:'#475569', bg:'#e2e8f0', path:'M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z' },
}
const priColor = p => ({Critical:'#dc2626',High:'#ea580c',Medium:'#d97706',Low:'#16a34a'}[p]||'#64748b')
const statusColor = s => ({Open:'#dc2626','In Progress':'#d97706',Resolved:'#059669'}[s]||'#64748b')
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

async function api(path, opts={}) {
  const r = await fetch(API+path, opts)
  if (!r.ok) throw new Error((await r.text()).slice(0,200) || r.statusText)
  return r.json()
}
function Icon({cat, size=26}) {
  const m = CAT_META[cat] || CAT_META.Other
  return <span className="cat-icon" style={{background:m.bg}} aria-hidden="true">
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={m.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={m.path}/></svg>
  </span>
}
function Reveal({children, className='', delay=0, as:Tag='div'}) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current; if (!el) return
    if (reducedMotion()) { el.classList.add('in'); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('in'); io.disconnect() } }, {threshold:.12})
    io.observe(el); return () => io.disconnect()
  }, [])
  return <Tag ref={ref} className={'reveal '+className} style={{'--d': delay+'ms'}}>{children}</Tag>
}
function Counter({value}) {
  const [n, setN] = useState(0); const ref = useRef(null); const done = useRef(false)
  useEffect(() => {
    if (value == null || isNaN(value)) return
    if (reducedMotion()) { setN(value); return }
    const el = ref.current
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || done.current) return; done.current = true; io.disconnect()
      const t0 = performance.now(), dur = 1100
      const tick = t => { const p = Math.min(1,(t-t0)/dur); setN(Math.round(value*(1-Math.pow(1-p,3)))); if (p<1) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    }, {threshold:.4})
    if (el) io.observe(el); return () => io.disconnect()
  }, [value])
  return <span ref={ref}>{value == null ? '—' : n}</span>
}
function Tilt({children, className=''}) {
  const ref = useRef(null)
  function move(e) {
    if (reducedMotion() || window.innerWidth < 860) return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX-r.left)/r.width - .5, y = (e.clientY-r.top)/r.height - .5
    ref.current.style.transform = `perspective(900px) rotateY(${x*7}deg) rotateX(${-y*7}deg) translateY(-5px)`
  }
  function leave(){ if (ref.current) ref.current.style.transform = '' }
  return <div ref={ref} className={'tilt '+className} onMouseMove={move} onMouseLeave={leave}>{children}</div>
}
function PinPicker({pos,setPos}) {
  useMapEvents({ click(e){ setPos([e.latlng.lat,e.latlng.lng]) } })
  return pos ? <Marker position={pos} icon={pulseIcon('#0d9488')}/> : null
}
function Bars({data}) {
  const max = Math.max(1,...Object.values(data||{}))
  const [on,setOn] = useState(false)
  useEffect(()=>{ const t=setTimeout(()=>setOn(true),80); return ()=>clearTimeout(t) },[data])
  if (!Object.keys(data||{}).length) return <p className="muted">No data yet</p>
  return <div>{Object.entries(data).map(([k,v],i)=>(
    <div key={k} className="bar-row"><span>{k}</span>
      <div className="bar-track"><div className="bar-fill" style={{width:on?(v/max*100)+'%':'0%', transitionDelay:(i*90)+'ms'}}/></div><b>{v}</b></div>
  ))}</div>
}
function SkeletonCards({n=3}) {
  return <div className="grid3" aria-label="Loading">{Array.from({length:n}).map((_,i)=>(
    <div className="card skeleton-card" key={i}><div className="sk sk-line w40"/><div className="sk sk-line w80"/><div className="sk sk-line w60"/><div className="sk sk-block"/></div>))}
  </div>
}

export default function App(){
  const [view,setView]=useState('home')
  const [adminTab,setAdminTab]=useState('overview')
  const [toast,setToast]=useState('')
  const [complaints,setComplaints]=useState([])
  const [analytics,setAnalytics]=useState(null)
  const [activity,setActivity]=useState([])
  const [feedbacks,setFeedbacks]=useState([])
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  const [scrolled,setScrolled]=useState(false)
  const glowRef = useRef(null)
  const notify=m=>{setToast(m); setTimeout(()=>setToast(''),3500)}
  const go=v=>{ setView(v); window.scrollTo({top:0,behavior:reducedMotion()?'auto':'smooth'}) }

  async function loadAll(){
    setLoading(true); setError('')
    try{
      const [c,a,act,fb]=await Promise.all([api('/api/complaints'),api('/api/analytics'),api('/api/activity'),api('/api/feedback')])
      setComplaints(c); setAnalytics(a); setActivity(act); setFeedbacks(fb)
    }catch(e){ setError('Backend not reachable at '+API+' — start backend: uvicorn main:app --reload --port 8000') }
    setLoading(false)
  }
  useEffect(()=>{loadAll()},[])
  useEffect(()=>{
    const onScroll=()=>setScrolled(window.scrollY>24)
    const onMove=e=>{ if(glowRef.current && window.innerWidth>860) glowRef.current.style.transform=`translate(${e.clientX-260}px,${e.clientY-260}px)` }
    window.addEventListener('scroll',onScroll,{passive:true}); window.addEventListener('mousemove',onMove)
    return ()=>{window.removeEventListener('scroll',onScroll); window.removeEventListener('mousemove',onMove)}
  },[])

  return <div className="app">
    <div className="cursor-glow" ref={glowRef} aria-hidden="true"/>
    {toast && <div className="toast" role="status"><span className="toast-check">✓</span>{toast}</div>}
    <header className={'topbar'+(scrolled?' shrunk':'')}>
      <div className="brand" onClick={()=>go('home')}><span className="logo">N</span><div><b>NammaFix</b><small>Mysuru • Smart Civic Reporting</small></div></div>
      <nav>
        {[['home','Home'],['report','Report Issue'],['track','Track']].map(([k,label])=>(
          <button key={k} className={'nav-btn'+(view===k?' active':'')} onClick={()=>go(k)}>{label}</button>))}
        <button className={'nav-btn admin-btn'+(view==='admin'?' active':'')} onClick={()=>{go('admin');loadAll()}}>Admin Dashboard</button>
      </nav>
    </header>
    {error && <div className="error-banner">{error} <button onClick={loadAll}>Retry</button></div>}
    <div key={view} className="view-enter">
      {view==='home' && <Home analytics={analytics} complaints={complaints} go={go} loading={loading}/>}
      {view==='report' && <Report notify={notify} reload={loadAll} go={go}/>}
      {view==='track' && <Track notify={notify}/>}
      {view==='admin' && <Admin tab={adminTab} setTab={setAdminTab} complaints={complaints} analytics={analytics}
          activity={activity} feedbacks={feedbacks} reload={loadAll} notify={notify} loading={loading}/>}
    </div>
    <footer className="footer">
      <div className="footer-brand"><span className="logo small-logo">N</span><b>NammaFix Mysuru</b></div>
      <p>Turning citizen reports into actionable civic intelligence.</p>
      <div className="footer-links">
        <button onClick={()=>go('report')}>Report</button><button onClick={()=>go('track')}>Track</button><button onClick={()=>go('admin')}>Admin</button>
      </div>
      <small>Cleaner • Safer • Smarter Mysuru</small>
    </footer>
  </div>
}

const SLIDES = [
  {k:'report', tag:'Photo-first reporting', title:'Snap it. Pin it. Done in 30 seconds.', text:'No login, no forms in triplicate. Photo + GPS location is enough for NammaFix to start working.', cta:'Report an issue', view:'report', color:'#0d9488', bg:'#ccfbf1'},
  {k:'triage', tag:'Smart triage', title:'Auto category, department & priority.', text:'Keywords classify the issue, the right department is assigned, and severity plus repeat reports decide the priority score.', cta:'See how it works', view:'home', color:'#b45309', bg:'#fef3c7'},
  {k:'merge', tag:'Duplicate merging', title:'One issue. One ticket. Every voice counted.', text:'Reports of the same problem within 50 metres merge into one complaint — repeat count rises, priority rises with it.', cta:'Track a complaint', view:'track', color:'#0284c7', bg:'#e0f2fe'},
  {k:'proof', tag:'Proof of fix', title:'Closed only when the fix is visible.', text:'Officials attach a proof-of-fix photo before closing, and citizens rate the resolution. Transparency, built in.', cta:'Open admin dashboard', view:'admin', color:'#059669', bg:'#d1fae5'},
]
function Carousel({go}) {
  const [idx,setIdx]=useState(0); const startX=useRef(null); const dragX=useRef(0); const [drag,setDrag]=useState(0)
  const next=()=>setIdx(i=>(i+1)%SLIDES.length), prev=()=>setIdx(i=>(i-1+SLIDES.length)%SLIDES.length)
  useEffect(()=>{ if(reducedMotion()) return; const t=setInterval(next,5200); return ()=>clearInterval(t) },[])
  function down(x){ startX.current=x; dragX.current=0 }
  function move(x){ if(startX.current==null) return; dragX.current=x-startX.current; setDrag(dragX.current) }
  function up(){ if(Math.abs(dragX.current)>55) (dragX.current<0?next:prev)(); startX.current=null; dragX.current=0; setDrag(0) }
  return <div className="carousel" aria-roledescription="carousel">
    <div className="carousel-viewport"
      onTouchStart={e=>down(e.touches[0].clientX)} onTouchMove={e=>move(e.touches[0].clientX)} onTouchEnd={up}
      onMouseDown={e=>down(e.clientX)} onMouseMove={e=>startX.current!=null&&move(e.clientX)} onMouseUp={up} onMouseLeave={()=>startX.current!=null&&up()}>
      <div className="carousel-track" style={{transform:`translateX(calc(${-idx*100}% + ${drag}px))`}}>
        {SLIDES.map(s=><article className="slide" key={s.k} style={{background:s.bg}}>
          <span className="slide-tag" style={{color:s.color,borderColor:s.color}}>{s.tag}</span>
          <h3>{s.title}</h3><p>{s.text}</p>
          <button className="primary shine" style={{background:s.color}} onClick={()=>go(s.view)}>{s.cta} →</button>
          <span className="slide-orb" style={{background:s.color}} aria-hidden="true"/>
          <span className="slide-orb orb2" style={{background:s.color}} aria-hidden="true"/>
        </article>)}
      </div>
    </div>
    <button className="car-arrow left" onClick={prev} aria-label="Previous slide">‹</button>
    <button className="car-arrow right" onClick={next} aria-label="Next slide">›</button>
    <div className="car-dots">{SLIDES.map((s,i)=>(
      <button key={s.k} className={'car-dot'+(i===idx?' active':'')} onClick={()=>setIdx(i)} aria-label={'Go to slide '+(i+1)}/>))}
    </div>
    <p className="swipe-hint">← swipe / drag →</p>
  </div>
}
function Ticker(){
  const items=[...CATS,...CATS]
  return <div className="ticker" aria-hidden="true"><div className="ticker-track">
    {items.map((c,i)=><span key={i} className="ticker-item"><span className="ticker-dot" style={{background:CAT_META[c].color}}/>{c}</span>)}
  </div></div>
}

function Home({analytics,complaints,go,loading}){
  const heroRef=useRef(null)
  useEffect(()=>{
    const onScroll=()=>{ if(heroRef.current && !reducedMotion()) heroRef.current.style.setProperty('--par', Math.min(60,window.scrollY*.18)+'px') }
    window.addEventListener('scroll',onScroll,{passive:true}); return ()=>window.removeEventListener('scroll',onScroll)
  },[])
  return <main>
    <section className="hero" ref={heroRef}>
      <span className="blob b1"/><span className="blob b2"/><span className="blob b3"/><span className="hero-grid"/>
      <div className="hero-copy">
        <span className="pill"><span className="live-dot"/> Smart City • Mysuru</span>
        <h1>See a civic problem?<br/><span>Report it in 30 seconds.</span></h1>
        <p>Photo + GPS location, no login. NammaFix auto-classifies the issue, assigns the department, merges duplicates within 50 metres, scores priority and gives you a tracking ID.</p>
        <div className="hero-btns">
          <button className="primary big shine" onClick={()=>go('report')}>Report an Issue</button>
          <button className="ghost big" onClick={()=>go('track')}>Track Complaint</button>
        </div>
        <div className="hero-stats">
          <div><b><Counter value={analytics?.total}/></b><small>Total reports</small></div>
          <div><b><Counter value={analytics?.resolved}/></b><small>Resolved</small></div>
          <div><b><Counter value={analytics?.open}/></b><small>Open now</small></div>
          <div><b><Counter value={analytics?.hotspots?.length}/></b><small>Hotspots</small></div>
        </div>
      </div>
      <div className="hero-map-wrap">
        <div className="hero-map">
          <MapContainer center={MYSURU} zoom={12} style={{height:'100%',width:'100%'}}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap"/>
            {complaints.map(c=><Marker key={c.id} position={[c.lat,c.lng]} icon={pulseIcon(statusColor(c.status))}><Popup><b>{c.id}</b><br/>{c.title}<br/>{c.status} • {c.priority}</Popup></Marker>)}
          </MapContainer>
        </div>
        <div className="map-chip chip-a"><span className="live-dot"/> Live civic map</div>
        <div className="map-chip chip-b">{complaints.length} reports pinned</div>
      </div>
    </section>
    <Ticker/>
    <section className="section">
      <Reveal><h2 className="section-title">How it works</h2></Reveal>
      <div className="grid3">
        {[['01','Report','Photo, description and GPS pin. No account needed.'],['02','Smart triage','Auto category, department, priority score and duplicate merging.'],['03','Track & verify','Tracking ID, status timeline, proof-of-fix photo and your feedback.']].map((x,i)=>(
          <Reveal key={x[0]} delay={i*120}><Tilt className="card step-card"><span className="step-num">{x[0]}</span><h3>{x[1]}</h3><p className="muted">{x[2]}</p></Tilt></Reveal>))}
      </div>
      <Reveal><h2 className="section-title" style={{marginTop:44}}>Why NammaFix feels different</h2></Reveal>
      <Reveal><Carousel go={go}/></Reveal>
      <Reveal><h2 className="section-title" style={{marginTop:44}}>Categories</h2></Reveal>
      <div className="cat-grid">{CATS.map((c,i)=>(
        <Reveal key={c} delay={i*70}><button className="cat-card" onClick={()=>go('report')}><Icon cat={c} size={30}/>{c}<span className="cat-go">Report →</span></button></Reveal>))}
      </div>
      <Reveal><h2 className="section-title" style={{marginTop:44}}>Recent reports</h2></Reveal>
      {loading && !complaints.length ? <SkeletonCards/> :
      <div className="swipe-row">{complaints.slice(0,8).map((c,i)=>(
        <Reveal key={c.id} delay={i*80} className="swipe-item"><ComplaintCard c={c}/></Reveal>))}
      </div>}
      {!complaints.length && !loading && <p className="muted">No reports loaded — check backend is running.</p>}
      <Reveal><h2 className="section-title" style={{marginTop:44}}>Questions, answered</h2></Reveal>
      <Faq/>
    </section>
  </main>
}
function Faq(){
  const [open,setOpen]=useState(0)
  const faqs=[
    ['Do I need an account to report?','No. Photo, description and GPS pin are enough. You get a tracking ID like NF-XXXXXX to follow your complaint.'],
    ['What if someone already reported the same issue?','Reports of the same category within 50 metres merge into one complaint. Your report raises the repeat count and the priority score.'],
    ['How is priority decided?','Priority score = severity × 10 + repeat reports × 4, capped at 100. Critical is 85+, High 70+, Medium 45+.'],
    ['When is a complaint closed?','Officials update the status and attach a proof-of-fix photo. You can then rate the resolution with feedback.'],
  ]
  return <div className="faq">{faqs.map(([q,a],i)=>(
    <div className={'faq-item'+(open===i?' open':'')} key={q}>
      <button className="faq-q" onClick={()=>setOpen(open===i?-1:i)} aria-expanded={open===i}>{q}<span className="faq-chev">▾</span></button>
      <div className="faq-a"><p>{a}</p></div>
    </div>))}
  </div>
}
function ComplaintCard({c}){
  const pct=Math.max(4,Math.min(100,c.priority_score||0))
  return <Tilt className="card complaint-card">
    <div className="row-between"><b className="cid">{c.id}</b><span className="badge" style={{background:statusColor(c.status)}}>{c.status}</span></div>
    <h3><Icon cat={c.category} size={20}/> {c.title}</h3>
    <p className="muted">{c.category} • {c.department}</p>
    <p className="muted">{c.address||'Mysuru'} • Reports: {c.repeat_count}</p>
    <div className="pri-row"><span className="badge" style={{background:priColor(c.priority)}}>{c.priority} • {c.priority_score}</span>
      <div className="pri-track"><div className="pri-fill" style={{width:pct+'%',background:priColor(c.priority)}}/></div></div>
    {c.photo && <img className="thumb" src={API+c.photo} alt=""/>}
  </Tilt>
}

function Report({notify,reload,go}){
  const [form,setForm]=useState({title:'',description:'',category:'',address:'',reporter_name:'',reporter_phone:''})
  const [pos,setPos]=useState(MYSURU); const [photo,setPhoto]=useState(null); const [preview,setPreview]=useState('')
  const [autoCat,setAutoCat]=useState(''); const [result,setResult]=useState(null); const [busy,setBusy]=useState(false)
  useEffect(()=>{ const t=setTimeout(async()=>{
    if((form.title+form.description).trim().length>3){
      try{ const r=await api('/api/classify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:form.title+' '+form.description})}); setAutoCat(r.category+' → '+r.department) }catch{}
    }},500); return ()=>clearTimeout(t)},[form.title,form.description])
  function gps(){ navigator.geolocation?.getCurrentPosition(p=>{setPos([p.coords.latitude,p.coords.longitude]);notify('GPS location captured')},()=>notify('GPS denied — tap map to set pin')) }
  async function submit(e){ e.preventDefault(); setBusy(true)
    const fd=new FormData(); Object.entries(form).forEach(([k,v])=>fd.append(k,v))
    fd.append('lat',pos[0]); fd.append('lng',pos[1]); if(photo) fd.append('photo',photo)
    try{ const r=await api('/api/complaints',{method:'POST',body:fd}); setResult(r); reload();
      notify(r.duplicate_merged?'Duplicate merged with existing complaint':'Complaint submitted successfully')
    }catch(err){ notify('Error: '+err.message) } setBusy(false) }
  if(result) return <main className="section narrow"><div className="card success-card pop-in">
    <span className="success-ring">✓</span>
    <h2>{result.duplicate_merged?'Already reported — merged!':'Complaint submitted!'}</h2>
    <p>Your tracking ID</p><div className="track-id">{result.id}</div>
    <p>{result.title}</p><p className="muted">{result.category} → {result.department} • {result.priority} priority ({result.priority_score}) • Reports: {result.repeat_count}</p>
    <div className="hero-btns center"><button className="primary shine" onClick={()=>go('track')}>Track this complaint</button>
    <button className="ghost" onClick={()=>setResult(null)}>Report another</button></div></div></main>
  return <main className="section"><Reveal><h2 className="section-title">Report an Issue</h2></Reveal>
    <form className="report-grid" onSubmit={submit}>
      <Reveal className="card form-card">
        <label>Title *</label><input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. Garbage pile near bus stand"/>
        <label>Description</label><textarea rows="4" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Describe the problem…"/>
        {autoCat && <p className="auto-cat pop-in">Auto-detected: <b>{autoCat}</b></p>}
        <label>Category (leave auto if unsure)</label>
        <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>
          <option value="">Auto-classify</option>{CATS.map(c=><option key={c}>{c}</option>)}
        </select>
        <label>Photo</label>
        <input type="file" accept="image/*" onChange={e=>{const f=e.target.files[0];setPhoto(f);setPreview(f?URL.createObjectURL(f):'')}}/>
        {preview && <img className="preview pop-in" src={preview} alt="preview"/>}
        <label>Address / Landmark</label><input value={form.address} onChange={e=>setForm({...form,address:e.target.value})} placeholder="Area, Mysuru"/>
        <div className="grid2"><div><label>Your name (optional)</label><input value={form.reporter_name} onChange={e=>setForm({...form,reporter_name:e.target.value})}/></div>
        <div><label>Phone (optional)</label><input value={form.reporter_phone} onChange={e=>setForm({...form,reporter_phone:e.target.value})}/></div></div>
        <button className="primary big full shine" disabled={busy}>{busy?'Submitting…':'Submit Complaint'}</button>
      </Reveal>
      <Reveal delay={140} className="card form-card">
        <div className="row-between"><h3>Location</h3><button type="button" className="ghost" onClick={gps}>Use my GPS</button></div>
        <p className="muted">Tap map to move pin. {pos[0].toFixed(5)}, {pos[1].toFixed(5)}</p>
        <div className="map-box"><MapContainer center={pos} zoom={13} style={{height:'100%',width:'100%'}}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap"/>
          <PinPicker pos={pos} setPos={setPos}/></MapContainer></div>
      </Reveal>
    </form></main>
}

function Track({notify}){
  const [id,setId]=useState(''); const [c,setC]=useState(null); const [rating,setRating]=useState(5); const [comment,setComment]=useState('')
  async function search(e){ e?.preventDefault(); try{ setC(await api('/api/complaints/'+id.trim().toUpperCase())) }catch{ notify('Complaint not found — check ID'); setC(null) } }
  async function feedback(){ try{ setC(await api(`/api/complaints/${c.id}/feedback`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rating,comment})})); notify('Thanks for your feedback!') }catch(e){notify(e.message)} }
  const stageIdx = c ? ({Open:0,'In Progress':1,Resolved:2}[c.status]??0) : 0
  return <main className="section narrow"><Reveal><h2 className="section-title">Track Complaint</h2></Reveal>
    <form className="track-form" onSubmit={search}><input value={id} onChange={e=>setId(e.target.value)} placeholder="Enter tracking ID e.g. NF-DEMO01"/><button className="primary shine">Track</button></form>
    {c && <div className="card pop-in">
      <div className="row-between"><h3>{c.id} — {c.title}</h3><span className="badge" style={{background:statusColor(c.status)}}>{c.status}</span></div>
      <div className="stage-track" aria-label="Complaint progress">
        <div className="stage-fill" style={{width:(stageIdx/2*100)+'%'}}/>
        {['Open','In Progress','Resolved'].map((s,i)=><span key={s} className={'stage-dot'+(i<=stageIdx?' done':'')} style={{left:(i/2*100)+'%'}} title={s}/>)}
      </div>
      <div className="stage-labels"><span>Open</span><span>In Progress</span><span>Resolved</span></div>
      <p className="muted">{c.category} → {c.department} • {c.priority} ({c.priority_score}) • Reports: {c.repeat_count}</p>
      <p>{c.description}</p><p className="muted">{c.address} • Assignee: {c.assignee}</p>
      {c.photo && <img className="preview" src={API+c.photo} alt=""/>}
      {c.proof_photo && <><h4>Proof of fix</h4><img className="preview" src={API+c.proof_photo} alt="proof"/></>}
      <h4>Status timeline</h4>
      <div className="timeline">{c.history.map((h,i)=><div key={h.id} className="tl-item" style={{animationDelay:(i*130)+'ms'}}><span className="dot" style={{background:statusColor(h.status)}}/><div><b>{h.status}</b><p className="muted">{h.note}<br/>{new Date(h.created_at).toLocaleString()}</p></div></div>)}</div>
      {c.status==='Resolved' && <div className="feedback-box"><h4>Rate the resolution</h4>
        <div>{[1,2,3,4,5].map(n=><button key={n} className={'star'+(n<=rating?' lit':'')} onClick={()=>setRating(n)} aria-label={n+' stars'}>{n<=rating?'★':'☆'}</button>)}</div>
        <textarea value={comment} onChange={e=>setComment(e.target.value)} placeholder="Your feedback…"/>
        <button className="primary shine" onClick={feedback}>Submit Feedback</button></div>}
      {c.feedback?.map(f=><p key={f.id} className="muted">★ {f.rating}/5 — {f.comment}</p>)}
    </div>}
  </main>
}

function Admin({tab,setTab,complaints,analytics,activity,feedbacks,reload,notify,loading}){
  const [filters,setFilters]=useState({search:'',status:'',category:'',priority_filter:'',department:''})
  const [filtered,setFiltered]=useState(null); const [selected,setSelected]=useState(null)
  useEffect(()=>{ const q=new URLSearchParams(Object.entries(filters).filter(([k,v])=>v)).toString()
    api('/api/complaints'+(q?'?'+q:'')).then(setFiltered).catch(()=>setFiltered(complaints)) },[filters,complaints])
  const tabs=[['overview','Overview'],['analytics','Analytics'],['complaints','All Complaints'],['map','Live Map'],['queue','Priority Queue'],['departments','Departments'],['hotspots','Hotspots'],['activity','Recent Activity'],['feedback','Citizen Feedback']]
  const list=filtered??complaints
  const activeIdx=tabs.findIndex(t=>t[0]===tab)
  return <main className="admin-layout">
    <aside className="sidebar"><h3>Admin</h3>
      <div className="side-tabs">
        <span className="side-indicator" style={{transform:`translateY(${activeIdx*48}px)`}} aria-hidden="true"/>
        {tabs.map(([k,label])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{label}</button>)}
      </div>
      <button className="refresh-btn" onClick={reload}>↻ Refresh data</button></aside>
    <section className="admin-main">
      <div key={tab} className="view-enter">
      {tab==='overview' && <>
        <h2 className="section-title">Dashboard Overview</h2>
        {loading && !analytics ? <SkeletonCards/> : <>
        <div className="stat-grid">
          {[['Total',analytics?.total,'#0d9488'],['Open',analytics?.open,'#dc2626'],['In Progress',analytics?.in_progress,'#d97706'],['Resolved',analytics?.resolved,'#059669'],['Critical',analytics?.critical,'#b91c1c'],['Hotspots',analytics?.hotspots?.length,'#ea580c']].map(([k,v,col],i)=>(
            <Reveal key={k} delay={i*80}><Tilt className="stat-card" ><span className="stat-bar" style={{background:col}}/><b><Counter value={v}/></b><small>{k}</small></Tilt></Reveal>))}
        </div>
        <h3>Top priority queue</h3><div className="grid3">{(analytics?.queue||[]).slice(0,6).map((c,i)=>(
          <Reveal key={c.id} delay={i*80}><ComplaintCard c={c}/></Reveal>))}</div></>}
      </>}
      {tab==='analytics' && <><h2 className="section-title">Analytics</h2><div className="grid2">
        <div className="card"><h3>By Category</h3><Bars data={analytics?.by_category}/></div>
        <div className="card"><h3>By Status</h3><Bars data={analytics?.by_status}/></div>
        <div className="card"><h3>By Priority</h3><Bars data={analytics?.by_priority}/></div>
        <div className="card"><h3>By Department</h3><Bars data={analytics?.by_department}/></div>
      </div></>}
      {tab==='complaints' && <><h2 className="section-title">All Complaints ({list.length})</h2>
        <div className="filters">
          <input placeholder="Search ID/title/address" value={filters.search} onChange={e=>setFilters({...filters,search:e.target.value})}/>
          <select value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}><option value="">All Status</option><option>Open</option><option>In Progress</option><option>Resolved</option></select>
          <select value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})}><option value="">All Categories</option>{CATS.map(c=><option key={c}>{c}</option>)}</select>
          <select value={filters.priority_filter} onChange={e=>setFilters({...filters,priority_filter:e.target.value})}><option value="">All Priority</option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select>
        </div>
        <div className="table-wrap"><table><thead><tr><th>ID</th><th>Title</th><th>Category</th><th>Department</th><th>Priority</th><th>Status</th><th>Reports</th><th></th></tr></thead>
        <tbody>{list.map((c,i)=><tr key={c.id} className="row-in" style={{animationDelay:(Math.min(i,12)*45)+'ms'}}><td>{c.id}</td><td>{c.title}</td><td>{c.category}</td><td>{c.department}</td>
          <td><span className="badge" style={{background:priColor(c.priority)}}>{c.priority} {c.priority_score}</span></td>
          <td><span className="badge" style={{background:statusColor(c.status)}}>{c.status}</span></td><td>{c.repeat_count}</td>
          <td><button className="ghost small" onClick={()=>setSelected(c)}>Manage</button></td></tr>)}</tbody></table>
        {!list.length && <p className="muted pad">No complaints match filters.</p>}</div>
        {selected && <Manage c={selected} close={()=>setSelected(null)} reload={reload} notify={notify}/>}
      </>}
      {tab==='map' && <><h2 className="section-title">Live Map</h2><div className="map-box tall"><MapContainer center={MYSURU} zoom={12} style={{height:'100%',width:'100%'}}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap"/>
        {complaints.map(c=><Marker key={c.id} position={[c.lat,c.lng]} icon={pulseIcon(statusColor(c.status))}><Popup><b>{c.id}</b><br/>{c.title}<br/>{c.status} • {c.priority}<br/>{c.department}</Popup></Marker>)}
      </MapContainer></div></>}
      {tab==='queue' && <><h2 className="section-title">Priority Queue (ranked)</h2>{(analytics?.queue||[]).map((c,i)=>(
        <Reveal key={c.id} delay={i*70}><div className="card row-between queue-card"><span><span className="rank">#{i+1}</span> <b>{c.id}</b> — {c.title} <span className="muted">({c.department})</span></span>
        <span className="badge" style={{background:priColor(c.priority)}}>{c.priority} {c.priority_score}</span></div></Reveal>))}</>}
      {tab==='departments' && <><h2 className="section-title">Department Management</h2><div className="grid3">
        {Object.entries(analytics?.by_department||{}).map(([d,n],i)=><Reveal key={d} delay={i*80}><Tilt className="card"><h3>{d}</h3><p className="muted"><Counter value={n}/> complaint(s) • Open: {complaints.filter(c=>c.department===d&&c.status!=='Resolved').length}</p></Tilt></Reveal>)}
      </div></>}
      {tab==='hotspots' && <><h2 className="section-title">Chronic Hotspots</h2>
        {(analytics?.hotspots||[]).map((h,i)=><Reveal key={i} delay={i*80}><div className="card hotspot-card"><span className="hotspot-pulse"/><h3>{h.address}</h3>
          <p className="muted">{h.complaints} complaint(s), {h.total_reports} total reports • {h.categories.join(', ')}</p></div></Reveal>)}
        {!analytics?.hotspots?.length && <p className="muted">No hotspots detected yet.</p>}</>}
      {tab==='activity' && <><h2 className="section-title">Recent Activity</h2>{activity.map((a,i)=>(
        <Reveal key={a.id} delay={Math.min(i,10)*60}><div className="card"><b>{a.complaint_id}</b> — <span className="badge" style={{background:statusColor(a.status)}}>{a.status}</span><p className="muted">{a.note} • {new Date(a.created_at).toLocaleString()}</p></div></Reveal>))}</>}
      {tab==='feedback' && <><h2 className="section-title">Citizen Feedback</h2>
        {feedbacks.map((f,i)=><Reveal key={f.id} delay={i*70}><div className="card"><b>{f.complaint_id}</b> <span className="stars-static">{'★'.repeat(f.rating)}{'☆'.repeat(5-f.rating)}</span> {f.rating}/5<p>{f.comment}</p>
          <p className="muted">{new Date(f.created_at).toLocaleString()}</p></div></Reveal>)}
        {!feedbacks.length && <p className="muted">No feedback yet. Feedback appears after citizens rate resolved complaints.</p>}</>}
      </div>
    </section>
  </main>
}

function Manage({c,close,reload,notify}){
  const [f,setF]=useState({status:c.status,priority_label:c.priority,department:c.department,assignee:c.assignee||'',remarks:c.remarks||''})
  const [proof,setProof]=useState(null); const [closing,setClosing]=useState(false)
  function doClose(){ setClosing(true); setTimeout(close,190) }
  async function save(){ const fd=new FormData(); Object.entries(f).forEach(([k,v])=>fd.append(k,v)); if(proof) fd.append('proof_photo',proof)
    try{ await api('/api/complaints/'+c.id,{method:'PATCH',body:fd}); notify('Complaint updated'); reload(); doClose() }
    catch(e){ notify('Error: '+e.message) } }
  return <div className={'modal-bg'+(closing?' closing':'')} onClick={doClose}><div className="modal" onClick={e=>e.stopPropagation()}>
    <div className="row-between"><h3>{c.id} — {c.title}</h3><button className="ghost small" onClick={doClose}>✕</button></div>
    <p className="muted">{c.category} • {c.address} • Reporter: {c.reporter_name||'Anonymous'} {c.reporter_phone}</p>
    <p>{c.description}</p>
    {c.photo && <img className="preview" src={API+c.photo} alt=""/>}
    <label>Status</label><select value={f.status} onChange={e=>setF({...f,status:e.target.value})}><option>Open</option><option>In Progress</option><option>Resolved</option></select>
    <label>Priority</label><select value={f.priority_label} onChange={e=>setF({...f,priority_label:e.target.value})}><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select>
    <label>Department</label><input value={f.department} onChange={e=>setF({...f,department:e.target.value})}/>
    <label>Assignee</label><input value={f.assignee} onChange={e=>setF({...f,assignee:e.target.value})} placeholder="Officer name"/>
    <label>Remarks</label><textarea value={f.remarks} onChange={e=>setF({...f,remarks:e.target.value})}/>
    <label>Proof-of-fix photo (required to close properly)</label>
    <input type="file" accept="image/*" onChange={e=>setProof(e.target.files[0])}/>
    {c.proof_photo && <img className="preview" src={API+c.proof_photo} alt="proof"/>}
    <button className="primary full shine" onClick={save}>Save Changes</button>
  </div></div>
}
