import os, json, math, random, string, shutil, sqlite3
from datetime import datetime, timezone
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

BASE = Path(__file__).parent
DB = BASE / "nammafix.db"
UPLOADS = BASE / "uploads"; UPLOADS.mkdir(exist_ok=True)

app = FastAPI(title="NammaFix API", version="2.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173","http://127.0.0.1:5173"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=UPLOADS), name="uploads")

CATEGORIES = {
 "Garbage & Sanitation": ("Health & Sanitation Department", 6, ["garbage","trash","waste","dump","smell","dirty","sanitation","bin","litter"]),
 "Road & Potholes": ("Public Works Department", 7, ["pothole","road","crack","footpath","pavement","bridge","divider"]),
 "Street Lighting": ("Electrical Department", 5, ["street light","streetlight","lamp","dark","light not","bulb"]),
 "Water Supply": ("Water Supply Department", 8, ["water","leak","pipe","drain","sewage","overflow","tap","borewell"]),
 "Public Safety": ("Public Safety Department", 9, ["danger","accident","unsafe","crime","fire","electric","wire","fallen tree","safety"]),
 "Stray Animals": ("Animal Control Department", 4, ["dog","stray","cow","animal","monkey","cattle"]),
 "Other": ("General Administration", 3, []),
}

def now(): return datetime.now(timezone.utc).isoformat()
def conn():
    c = sqlite3.connect(DB); c.row_factory = sqlite3.Row; return c

def init_db():
    c = conn()
    c.executescript("""
    CREATE TABLE IF NOT EXISTS complaints(
      id TEXT PRIMARY KEY, title TEXT, description TEXT, category TEXT, department TEXT,
      severity INTEGER, priority_score INTEGER, priority TEXT, status TEXT DEFAULT 'Open',
      lat REAL, lng REAL, address TEXT, photo TEXT, proof_photo TEXT,
      reporter_name TEXT, reporter_phone TEXT, assignee TEXT, remarks TEXT,
      repeat_count INTEGER DEFAULT 1, created_at TEXT, updated_at TEXT);
    CREATE TABLE IF NOT EXISTS history(
      id INTEGER PRIMARY KEY AUTOINCREMENT, complaint_id TEXT, status TEXT, note TEXT, created_at TEXT);
    CREATE TABLE IF NOT EXISTS feedback(
      id INTEGER PRIMARY KEY AUTOINCREMENT, complaint_id TEXT, rating INTEGER, comment TEXT, created_at TEXT);
    """)
    if c.execute("SELECT COUNT(*) FROM complaints").fetchone()[0] == 0:
        seed(c)
    c.commit(); c.close()

def classify(text):
    t = text.lower(); best, score = "Other", 0
    for cat, (_, _, kws) in CATEGORIES.items():
        s = sum(1 for k in kws if k in t)
        if s > score: best, score = cat, s
    return best

def priority(severity, repeats):
    score = min(100, severity*10 + min(repeats,5)*4)
    label = "Critical" if score>=85 else "High" if score>=70 else "Medium" if score>=45 else "Low"
    return score, label

def haversine_m(lat1,lng1,lat2,lng2):
    R=6371000; p1,p2=math.radians(lat1),math.radians(lat2)
    dp=math.radians(lat2-lat1); dl=math.radians(lng2-lng1)
    a=math.sin(dp/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2*R*math.asin(math.sqrt(a))

def row_dict(r):
    d=dict(r); return d

def get_complaint(c, cid):
    r=c.execute("SELECT * FROM complaints WHERE id=?",(cid,)).fetchone()
    if not r: raise HTTPException(404,"Complaint not found")
    d=row_dict(r)
    d["history"]=[dict(x) for x in c.execute("SELECT * FROM history WHERE complaint_id=? ORDER BY id",(cid,))]
    d["feedback"]=[dict(x) for x in c.execute("SELECT * FROM feedback WHERE complaint_id=? ORDER BY id",(cid,))]
    return d

def seed(c):
    demos=[
     ("NF-DEMO01","Garbage pile near bus stand","Garbage dumped on roadside, bad smell","Garbage & Sanitation",12.3052,76.6552,"Kuvempunagar, Mysuru","Open",3),
     ("NF-DEMO02","Big pothole on main road","Deep pothole causing traffic danger","Road & Potholes",12.2958,76.6394,"Sayyaji Rao Road, Mysuru","In Progress",5),
     ("NF-DEMO03","Street light not working","Street light off for 3 days, road dark","Street Lighting",12.3375,76.6328,"Vijayanagar, Mysuru","Open",2),
     ("NF-DEMO04","Water pipe leakage","Water leaking from pipe, road flooded","Water Supply",12.3020,76.6460,"Lakshmipuram, Mysuru","Open",4),
     ("NF-DEMO05","Stray dogs near school","Stray dogs chasing students","Stray Animals",12.3120,76.6200,"Saraswathipuram, Mysuru","Resolved",1),
     ("NF-DEMO06","Fallen electric wire","Electric wire hanging low, public safety risk","Public Safety",12.2900,76.6600,"Nazarbad, Mysuru","Open",6),
    ]
    for cid,title,desc,cat,lat,lng,addr,status,repeats in demos:
        dept,sev,_=CATEGORIES[cat]; score,label=priority(sev,repeats)
        c.execute("INSERT INTO complaints VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          (cid,title,desc,cat,dept,sev,score,label,status,lat,lng,addr,None,None,"Demo Citizen","", "Unassigned","",repeats,now(),now()))
        c.execute("INSERT INTO history(complaint_id,status,note,created_at) VALUES (?,?,?,?)",(cid,"Open","Complaint reported",now()))
        if status!="Open":
            c.execute("INSERT INTO history(complaint_id,status,note,created_at) VALUES (?,?,?,?)",(cid,status,f"Status updated to {status}",now()))

init_db()

@app.get("/")
def root(): return {"app":"NammaFix API","version":"2.0","docs":"/docs"}

@app.get("/api/categories")
def categories():
    return [{"name":k,"department":v[0],"severity":v[1]} for k,v in CATEGORIES.items()]

@app.post("/api/classify")
def classify_api(payload: dict):
    cat=classify(payload.get("text",""))
    dept,sev,_=CATEGORIES[cat]
    return {"category":cat,"department":dept,"severity":sev}

async def save_photo(photo):
    if not photo or not photo.filename: return None
    ext=Path(photo.filename).suffix or ".jpg"
    name=f"{datetime.now().strftime('%Y%m%d%H%M%S')}_{''.join(random.choices(string.ascii_uppercase+string.digits,k=6))}{ext}"
    with open(UPLOADS/name,"wb") as f: shutil.copyfileobj(photo.file,f)
    return f"/uploads/{name}"

@app.post("/api/complaints")
async def create_complaint(title:str=Form(...), description:str=Form(""), category:str=Form(""),
    lat:float=Form(...), lng:float=Form(...), address:str=Form(""),
    reporter_name:str=Form(""), reporter_phone:str=Form(""), photo:UploadFile=File(None)):
    cat = category if category in CATEGORIES else classify(f"{title} {description}")
    dept,sev,_=CATEGORIES[cat]
    c=conn()
    # duplicate merging within 50m, same category, not resolved
    for r in c.execute("SELECT * FROM complaints WHERE category=? AND status!='Resolved'",(cat,)):
        if haversine_m(lat,lng,r["lat"],r["lng"])<=50:
            repeats=r["repeat_count"]+1; score,label=priority(sev,repeats)
            c.execute("UPDATE complaints SET repeat_count=?,priority_score=?,priority=?,updated_at=? WHERE id=?",
                      (repeats,score,label,now(),r["id"]))
            c.execute("INSERT INTO history(complaint_id,status,note,created_at) VALUES (?,?,?,?)",
                      (r["id"],r["status"],f"Duplicate report merged (repeat #{repeats})",now()))
            c.commit(); d=get_complaint(c,r["id"]); c.close()
            d["duplicate_merged"]=True; return d
    cid="NF-"+"".join(random.choices(string.ascii_uppercase+string.digits,k=6))
    while c.execute("SELECT 1 FROM complaints WHERE id=?",(cid,)).fetchone():
        cid="NF-"+"".join(random.choices(string.ascii_uppercase+string.digits,k=6))
    photo_url=await save_photo(photo)
    score,label=priority(sev,1)
    c.execute("INSERT INTO complaints VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      (cid,title,description,cat,dept,sev,score,label,"Open",lat,lng,address,photo_url,None,
       reporter_name,reporter_phone,"Unassigned","",1,now(),now()))
    c.execute("INSERT INTO history(complaint_id,status,note,created_at) VALUES (?,?,?,?)",(cid,"Open","Complaint reported",now()))
    c.commit(); d=get_complaint(c,cid); c.close(); d["duplicate_merged"]=False; return d

@app.get("/api/complaints")
def list_complaints(status:str="",category:str="",priority_filter:str="",department:str="",search:str=""):
    c=conn(); rows=[row_dict(r) for r in c.execute("SELECT * FROM complaints ORDER BY priority_score DESC, created_at DESC")]
    c.close()
    def ok(d):
        return (not status or d["status"]==status) and (not category or d["category"]==category) \
          and (not priority_filter or d["priority"]==priority_filter) and (not department or d["department"]==department) \
          and (not search or search.lower() in (d["id"]+d["title"]+d["description"]+d["address"]).lower())
    return [d for d in rows if ok(d)]

@app.get("/api/complaints/{cid}")
def one_complaint(cid:str):
    c=conn(); d=get_complaint(c,cid.upper()); c.close(); return d

@app.patch("/api/complaints/{cid}")
async def update_complaint(cid:str, status:str=Form(""), priority_label:str=Form(""), department:str=Form(""),
    assignee:str=Form(""), remarks:str=Form(""), proof_photo:UploadFile=File(None)):
    c=conn(); d=get_complaint(c,cid.upper())
    proof=await save_photo(proof_photo) if proof_photo and proof_photo.filename else d["proof_photo"]
    new_status=status or d["status"]
    c.execute("""UPDATE complaints SET status=?,priority=?,department=?,assignee=?,remarks=?,proof_photo=?,updated_at=? WHERE id=?""",
      (new_status, priority_label or d["priority"], department or d["department"],
       assignee or d["assignee"], remarks if remarks!="" else d["remarks"], proof, now(), cid.upper()))
    if new_status!=d["status"]:
        c.execute("INSERT INTO history(complaint_id,status,note,created_at) VALUES (?,?,?,?)",
                  (cid.upper(),new_status,remarks or f"Status updated to {new_status}",now()))
    c.commit(); out=get_complaint(c,cid.upper()); c.close(); return out

@app.post("/api/complaints/{cid}/feedback")
def add_feedback(cid:str, payload:dict):
    c=conn(); get_complaint(c,cid.upper())
    c.execute("INSERT INTO feedback(complaint_id,rating,comment,created_at) VALUES (?,?,?,?)",
              (cid.upper(), int(payload.get("rating",5)), payload.get("comment",""), now()))
    c.commit(); out=get_complaint(c,cid.upper()); c.close(); return out

@app.get("/api/feedback")
def all_feedback():
    c=conn(); rows=[dict(r) for r in c.execute("SELECT * FROM feedback ORDER BY id DESC")]; c.close(); return rows

@app.get("/api/activity")
def activity():
    c=conn(); rows=[dict(r) for r in c.execute("SELECT * FROM history ORDER BY id DESC LIMIT 30")]; c.close(); return rows

@app.get("/api/analytics")
def analytics():
    c=conn(); rows=[row_dict(r) for r in c.execute("SELECT * FROM complaints")]; c.close()
    def count(key):
        out={}
        for r in rows: out[r[key]]=out.get(r[key],0)+1
        return out
    # hotspots: cluster within 300m, >=2 complaints or repeat>=3
    hotspots=[]; used=set()
    for r in rows:
        if r["id"] in used: continue
        cluster=[x for x in rows if haversine_m(r["lat"],r["lng"],x["lat"],x["lng"])<=300]
        total_repeats=sum(x["repeat_count"] for x in cluster)
        if len(cluster)>=2 or total_repeats>=3:
            hotspots.append({"address":r["address"] or "Mysuru","lat":r["lat"],"lng":r["lng"],
                             "complaints":len(cluster),"total_reports":total_repeats,
                             "categories":list({x["category"] for x in cluster})})
            used.update(x["id"] for x in cluster)
    return {
      "total":len(rows),
      "open":sum(1 for r in rows if r["status"]=="Open"),
      "in_progress":sum(1 for r in rows if r["status"]=="In Progress"),
      "resolved":sum(1 for r in rows if r["status"]=="Resolved"),
      "critical":sum(1 for r in rows if r["priority"]=="Critical"),
      "by_status":count("status"),"by_category":count("category"),
      "by_priority":count("priority"),"by_department":count("department"),
      "hotspots":sorted(hotspots,key=lambda h:-h["total_reports"]),
      "queue":sorted([r for r in rows if r["status"]!="Resolved"],key=lambda r:-r["priority_score"])[:10],
    }
