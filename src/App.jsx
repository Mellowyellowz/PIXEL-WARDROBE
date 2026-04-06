import { useState, useEffect, useRef, useCallback } from "react";

const CATEGORIES = [
  { id: "all",       label: "ALL",       icon: "■" },
  { id: "top",       label: "TOPS",      icon: "▲" },
  { id: "bottom",    label: "BOTTOMS",   icon: "▼" },
  { id: "outerwear", label: "OUTER",     icon: "●" },
  { id: "shoes",     label: "SHOES",     icon: "◆" },
  { id: "accessory", label: "ACCESSORY", icon: "★" },
];
const EMOJI_MAP = { top:"👕", bottom:"👖", shoes:"👟", outerwear:"🧥", accessory:"💍" };
export default function VirtualWardrobe() {
  const [clothes, setClothes]             = useState([]);
  const [activeTab, setActiveTab]         = useState("wardrobe");
  const [filterCat, setFilterCat]         = useState("all");
  const [searchQuery, setSearchQuery]     = useState("");
  const [outfit, setOutfit]               = useState({ top:null, bottom:null, shoes:null, outerwear:null, accessory:[] });
  const [showUpload, setShowUpload]       = useState(false);
  const [newItem, setNewItem]             = useState({ name:"", category:"top", tags:"" });
  const [originalImg, setOriginalImg]     = useState(null);
  const [savedOutfits, setSavedOutfits]   = useState([]);
  const [outfitName, setOutfitName]       = useState("");
  const [outfitTags, setOutfitTags]       = useState("");
  const [toast, setToast]                 = useState(null);
  const [viewItem, setViewItem]           = useState(null);
  const [editingItem, setEditingItem]     = useState(null);
  const [savedModal, setSavedModal]       = useState(null);
  const [editMode, setEditMode]           = useState(false);
  const [selectedItems, setSelectedItems] = useState(new Set());
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmDeleteOutfit, setConfirmDeleteOutfit] = useState(null);
  const [confirmDeleteBulk, setConfirmDeleteBulk] = useState(false);
  const [blockedByOutfits, setBlockedByOutfits] = useState(null);
  const [viewOutfit, setViewOutfit] = useState(null);
  const [showMoodBoard, setShowMoodBoard] = useState(false);
  const [savedSearchQuery, setSavedSearchQuery] = useState("");
  const [savedTagFilter, setSavedTagFilter] = useState("all");
  const [savedEditMode, setSavedEditMode] = useState(false);
  const [selectedOutfits, setSelectedOutfits] = useState(new Set());
  const [confirmDeleteOutfitsBulk, setConfirmDeleteOutfitsBulk] = useState(false);
  const fileRef = useRef();

  useEffect(() => { loadData(); }, []);

  const showToast = (msg, type="ok") => { setToast({msg,type}); setTimeout(()=>setToast(null),2600); };

  const loadData = async () => {
    try { const c=localStorage.getItem("pw2-clothes"); if(c) setClothes(JSON.parse(c)||[]); } catch{}
    try { const o=localStorage.getItem("pw2-outfits"); if(o) setSavedOutfits(JSON.parse(o)||[]); } catch{}
  };
  const saveClothes = async (l) => { try{ localStorage.setItem("pw2-clothes", JSON.stringify(l)); }catch{} };
  const saveOutfits = async (l) => { try{ localStorage.setItem("pw2-outfits", JSON.stringify(l)); }catch{} };

  const resetUpload = () => {
    setOriginalImg(null);
    setNewItem({ name:"", category:"top", tags:"" });
    if(fileRef.current) fileRef.current.value="";
  };

  // ── Pick file → auto-compress if > 5MB, then load ──
  const handleFile = useCallback(async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

    const readAsDataUrl = (f) => new Promise(res => {
      const r = new FileReader();
      r.onload = ev => res(ev.target.result);
      r.readAsDataURL(f);
    });

    const compressDataUrl = (dataUrl, maxDim = 1200, quality = 0.82) => new Promise(res => {
      const img = new Image();
      img.onload = () => {
        let { width: w, height: h } = img;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
          else       { w = Math.round(w * maxDim / h); h = maxDim; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        res(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => { showToast("! COMPRESS FAILED, USING ORIGINAL","err"); res(dataUrl); };
      img.src = dataUrl;
    });

    const dataUrl = await readAsDataUrl(file);

    if (file.size > MAX_BYTES) {
      showToast("COMPRESSING...", "ok");
      const compressed = await compressDataUrl(dataUrl);
      setOriginalImg(compressed);
      showToast("COMPRESSED & READY", "ok");
    } else {
      setOriginalImg(dataUrl);
    }
  }, []);

  const handleAdd = () => {
    const finalImg = originalImg || null;
    const autoName = newItem.name.trim() || `${CATEGORIES.find(c=>c.id===newItem.category)?.label || "ITEM"} ${String(clothes.length+1).padStart(3,"0")}`;
    const item = { id:Date.now().toString(), ...newItem, name: autoName, img:finalImg,
      tags: newItem.tags.split(",").map(t=>t.trim()).filter(Boolean),
      createdAt: new Date().toISOString() };
    const updated = [item,...clothes];
    // close immediately — save in background
    setClothes(updated);
    setNewItem({name:"",category:"top",tags:""});
    resetUpload();
    setShowUpload(false);
    setFilterCat("all");
    setSearchQuery("");
    showToast("ITEM SAVED!");
    saveClothes(updated); // fire-and-forget
  };

  const handleDelete = async (id) => {
    const updated = clothes.filter(c=>c.id!==id);
    setClothes(updated); await saveClothes(updated);
    setViewItem(null);
    setEditingItem(null);
    const no={...outfit};
    Object.keys(no).forEach(k=>{
      if(k==="accessory") no[k]=(no[k]||[]).filter(a=>a.id!==id);
      else if(no[k]?.id===id) no[k]=null;
    });
    setOutfit(no);
    showToast("DELETED.");
  };

  const handleBulkDelete = async () => {
    if (selectedItems.size === 0) return;
    const updated = clothes.filter(c=>!selectedItems.has(c.id));
    setClothes(updated); saveClothes(updated);
    const no={...outfit};
    Object.keys(no).forEach(k=>{
      if(k==="accessory") no[k]=(no[k]||[]).filter(a=>!selectedItems.has(a.id));
      else if(selectedItems.has(no[k]?.id)) no[k]=null;
    });
    setOutfit(no);
    showToast(`DELETED ${selectedItems.size} ITEMS`);
    setSelectedItems(new Set());
    setEditMode(false);
  };

  const addToOutfit = (item) => {
    const k = ["top","bottom","shoes","outerwear","accessory"].includes(item.category)?item.category:"top";
    if (k === "accessory") {
      setOutfit(prev => {
        const arr = prev.accessory || [];
        const exists = arr.find(a=>a.id===item.id);
        if (exists) return {...prev, accessory: arr.filter(a=>a.id!==item.id)};
        if (arr.length >= 3) { showToast("! MAX 3 ACCESSORIES","err"); return prev; }
        return {...prev, accessory: [...arr, item]};
      });
    } else {
      setOutfit(prev=>({...prev,[k]:prev[k]?.id===item.id?null:item}));
    }
    setActiveTab("outfit");
  };

  const saveOutfit = async () => {
    const pieces = [outfit.outerwear,outfit.top,outfit.bottom,outfit.shoes,...(outfit.accessory||[])].filter(Boolean);
    if(pieces.length<2){showToast("! SELECT 2+ ITEMS","err");return;}
    const name = outfitName.trim()||`OUTFIT_${String(savedOutfits.length+1).padStart(3,"0")}`;
    const tags = outfitTags.split(",").map(t=>t.trim().toUpperCase()).filter(Boolean);
    const o = {id:Date.now().toString(),name,tags,outfit:{...outfit},createdAt:new Date().toISOString()};
    const updated=[o,...savedOutfits]; setSavedOutfits(updated);
    setOutfitName("");
    setOutfitTags("");
    setSavedModal(o);
    setOutfit({ top:null, bottom:null, shoes:null, outerwear:null, accessory:[] });
    saveOutfits(updated); // fire-and-forget
  };

  const deleteOutfit = async (id) => {
    const updated=savedOutfits.filter(o=>o.id!==id); setSavedOutfits(updated); await saveOutfits(updated);
    setSavedSearchQuery("");
    const remainingTags = new Set(updated.flatMap(o=>o.tags||[]));
    if (savedTagFilter!=="all" && !remainingTags.has(savedTagFilter)) setSavedTagFilter("all");
    showToast("DELETED.");
  };

  const handleBulkDeleteOutfits = async () => {
    const updated = savedOutfits.filter(o=>!selectedOutfits.has(o.id));
    setSavedOutfits(updated); await saveOutfits(updated);
    showToast(`DELETED ${selectedOutfits.size} OUTFITS`);
    setSelectedOutfits(new Set());
    setSavedEditMode(false);
    setSavedSearchQuery("");
    setSavedTagFilter("all");
  };

  const handleSaveEdit = () => {
    if (!editingItem || !viewItem) return;
    const updated = clothes.map(c => c.id === viewItem.id
      ? { ...c, name: editingItem.name.trim() || c.name, category: editingItem.category,
          tags: editingItem.tags.split(",").map(t=>t.trim()).filter(Boolean) }
      : c
    );
    setClothes(updated); saveClothes(updated);
    setViewItem(updated.find(c=>c.id===viewItem.id)||null);
    setEditingItem(null);
    showToast("SAVED!");
  };

  // ── Share outfit as image via Canvas ──
  const shareOutfit = async (o) => {
    try {
      const SIZE = 600;
      const canvas = document.createElement("canvas");
      canvas.width = SIZE; canvas.height = SIZE;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, SIZE, SIZE);

      const outfit = o.outfit;
      const b = {
        top: outfit.top, outerwear: outfit.outerwear,
        bottom: outfit.bottom, shoes: outfit.shoes,
        acc: Array.isArray(outfit.accessory)?outfit.accessory:outfit.accessory?[outfit.accessory]:[]
      };

      const PAD = 20;
      const COL = (SIZE - PAD*3) / 2;
      const H = SIZE - PAD*2;

      const drawItem = (item, x, y, w, h) => new Promise(res => {
        if (!item) return res();
        if (item.img) {
          const img = new Image();
          img.onload = () => {
            const scale = Math.min(w/img.width, h/img.height);
            const dw = img.width*scale, dh = img.height*scale;
            ctx.drawImage(img, x+(w-dw)/2, y+(h-dh)/2, dw, dh);
            res();
          };
          img.onerror = () => res();
          img.src = item.img;
        } else {
          ctx.fillStyle = "#fff";
          ctx.font = `${Math.round(Math.min(w,h)*0.5)}px serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(EMOJI_MAP[item.category]||"👕", x+w/2, y+h/2);
          res();
        }
      });

      // LEFT col: top 38% + bottom rest
      const topH = H * 0.38;
      const botH = H - topH - PAD;
      await drawItem(b.top, PAD, PAD, COL, topH);
      await drawItem(b.bottom, PAD, PAD+topH+PAD, COL, botH);

      // RIGHT col: rows
      const hasOuter=!!b.outerwear, hasShoes=!!b.shoes, acc=b.acc;
      const rows=[];
      if(acc.length===0){
        if(hasOuter) rows.push({type:"s",item:b.outerwear});
        if(hasShoes) rows.push({type:"s",item:b.shoes,bottom:true});
      } else if(acc.length===1){
        if(hasOuter) rows.push({type:"s",item:b.outerwear});
        rows.push({type:"s",item:acc[0]});
        if(hasShoes) rows.push({type:"s",item:b.shoes,bottom:true});
      } else if(acc.length===2){
        if(hasOuter) rows.push({type:"s",item:b.outerwear});
        rows.push({type:"p",left:acc[0],right:acc[1]});
        if(hasShoes) rows.push({type:"s",item:b.shoes,bottom:true});
      } else if(acc.length===3){
        if(hasOuter) rows.push({type:"s",item:b.outerwear});
        rows.push({type:"s",item:acc[0]});
        rows.push({type:"p",left:acc[1],right:acc[2]});
        if(hasShoes) rows.push({type:"s",item:b.shoes,bottom:true});
      }

      const shoeH = 69.25/195 * H;
      const fixedH = rows.filter(r=>r.bottom||r.type==="p").reduce((a,r)=>a+(r.bottom?shoeH:45/195*H),0);
      const gaps = (rows.length-1) * PAD;
      const flexRows = rows.filter(r=>!r.bottom&&r.type==="s").length;
      const flexH = flexRows>0 ? (H - fixedH - gaps) / flexRows : 0;

      let ry = PAD;
      for (const row of rows) {
        const rx = PAD*2 + COL;
        const rh = row.bottom ? shoeH : row.type==="p" ? 45/195*H : flexH;
        const actualY = row.bottom ? PAD + H - shoeH : ry;
        if (row.type==="s") {
          await drawItem(row.item, rx, actualY, COL, rh);
        } else {
          const half = (COL - PAD/2) / 2;
          await drawItem(row.left, rx, ry, half, rh);
          await drawItem(row.right, rx+half+PAD/2, ry, half, rh);
        }
        if (!row.bottom) ry += rh + PAD;
      }

      // Watermark
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("PIXEL WARDROBE", SIZE-16, SIZE-12);

      canvas.toBlob(async (blob) => {
        try {
          const file = new File([blob], `${o.name}.png`, {type:"image/png"});
          if (navigator.share && navigator.canShare?.({files:[file]})) {
            await navigator.share({files:[file], title:o.name});
          } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url; a.download = `${o.name}.png`; a.click();
            URL.revokeObjectURL(url);
            showToast("IMAGE SAVED!", "ok");
          }
        } catch { showToast("! SHARE CANCELLED", "err"); }
      }, "image/png");
    } catch { showToast("! SHARE FAILED", "err"); }
  };
  const getOutfitsUsingItem = (id) => savedOutfits.filter(o => {
    const {accessory, ...rest} = o.outfit;
    const pieces = [...Object.values(rest).filter(Boolean),
      ...(Array.isArray(accessory)?accessory:accessory?[accessory]:[])];
    return pieces.some(p => p.id === id);
  });

  const getOutfitsUsingItems = (ids) => savedOutfits.filter(o => {
    const {accessory, ...rest} = o.outfit;
    const pieces = [...Object.values(rest).filter(Boolean),
      ...(Array.isArray(accessory)?accessory:accessory?[accessory]:[])];
    return pieces.some(p => ids.has(p.id));
  });

  const filtered = (() => {
    let result = filterCat==="all" ? clothes : clothes.filter(c=>c.category===filterCat);
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.tags||[]).some(t=>t.toLowerCase().includes(q))
      );
    }
    return result;
  })();

  // ── Shared image display — black bg behind all images ──
  const ImgBox = ({item,style={}}) => (
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",
      background: item.img ? "#000" : (item.color || "#000"), ...style}}>
      {item.img
        ? <img src={item.img} alt={item.name} style={{width:"100%",height:"100%",objectFit:"contain"}}/>
        : <span style={{fontSize:28}}>{EMOJI_MAP[item.category]||"👕"}</span>
      }
    </div>
  );

  return (
    <div style={{fontFamily:"'Press Start 2P',monospace",background:"#fff",minHeight:"100vh",color:"#000"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:#000;overflow-x:hidden;}
        .px-btn{font-family:'Press Start 2P',monospace;background:#000;color:#fff;border:2px solid #000;padding:10px 14px;font-size:8px;cursor:pointer;letter-spacing:1px;box-shadow:3px 3px 0 #555;}
        @media(hover:hover){.px-btn:hover{box-shadow:1px 1px 0 #555;transform:translate(2px,2px);}}
        .px-btn:active{box-shadow:1px 1px 0 #555;transform:translate(2px,2px);}
        .px-btn:disabled{opacity:.4;cursor:not-allowed;transform:none;box-shadow:3px 3px 0 #555;}
        .px-btn-inv{font-family:'Press Start 2P',monospace;background:#fff;color:#000;border:2px solid #000;padding:10px 14px;font-size:8px;cursor:pointer;letter-spacing:1px;box-shadow:3px 3px 0 #000;}
        @media(hover:hover){.px-btn-inv:hover{box-shadow:1px 1px 0 #000;transform:translate(2px,2px);}}
        .px-btn-inv:active{box-shadow:1px 1px 0 #000;transform:translate(2px,2px);}
        .px-tab{font-family:'Press Start 2P',monospace;font-size:7px;padding:12px 10px;cursor:pointer;border-right:2px solid #000;border-bottom:2px solid #000;background:#fff;color:#888;letter-spacing:1px;white-space:nowrap;flex:1;text-align:center;}
        .px-tab:last-child{border-right:none;}
        .px-tab.active{background:#000;color:#fff;}
        .px-tab:hover:not(.active){background:#eee;color:#000;}
        .px-chip{font-family:'Press Start 2P',monospace;font-size:6px;padding:7px 10px;cursor:pointer;border:2px solid #000;background:#fff;color:#000;letter-spacing:1px;box-shadow:2px 2px 0 #000;transition:all .1s;}
        .px-chip.active{background:#000;color:#fff;}
        .px-chip:hover:not(.active){background:#eee;}
        .px-input{font-family:'Press Start 2P',monospace;font-size:8px;border:2px solid #000;padding:12px;background:#fff;color:#000;width:100%;outline:none;box-shadow:inset 2px 2px 0 #ccc;}
        .px-input:focus{box-shadow:inset 2px 2px 0 #000;}
        .px-card{border:2px solid #000;background:#fff;cursor:pointer;box-sizing:border-box;width:100%;min-width:0;overflow:hidden;}
        .px-card:active{opacity:0.85;}
        .modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:100;display:flex;align-items:flex-end;justify-content:center;}
        .modal{background:#fff;border:3px solid #000;border-bottom:none;box-shadow:8px 8px 0 #000;width:100%;max-width:560px;max-height:92vh;overflow-y:auto;border-radius:0;}
        .toast{position:fixed;bottom:calc(90px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);font-family:'Press Start 2P',monospace;font-size:8px;padding:10px 20px;z-index:999;border:2px solid #000;box-shadow:4px 4px 0 #000;animation:popUp .15s ease;white-space:nowrap;}
        .toast.ok{background:#000;color:#fff;}
        .toast.err{background:#fff;color:#000;}
        @keyframes popUp{from{opacity:0;transform:translateX(-50%) translateY(8px);}to{opacity:1;transform:translateX(-50%) translateY(0);}}
        ::-webkit-scrollbar{display:none;}
        *{-ms-overflow-style:none;scrollbar-width:none;}
        select.px-input{appearance:none;cursor:pointer;}
        @keyframes spin{to{transform:rotate(360deg)}}
        .spin{display:inline-block;width:10px;height:10px;border:2px solid #444;border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite;flex-shrink:0;}
        .upload-zone{border:2px dashed #000;padding:32px 20px;text-align:center;cursor:pointer;transition:background .1s;}
        .upload-zone:active{background:#f5f5f5;}
        .closet-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;box-sizing:border-box;}
        .deselect-x{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:22px;color:#fff;background:rgba(0,0,0,0.55);opacity:0;transition:opacity .15s;pointer-events:none;}
        @media(hover:hover){div:hover>.deselect-x{opacity:1;}}
        @media(hover:none){div:active>.deselect-x{opacity:1;}}
        .add-item-fab{position:fixed;bottom:calc(env(safe-area-inset-bottom) + 12px);left:0;right:0;z-index:49;display:flex;justify-content:center;padding:0 16px;}
      `}</style>

      {/* HEADER */}
      <header style={{borderBottom:"3px solid #000",background:"#000",position:"sticky",top:0,zIndex:50,
        paddingTop:"env(safe-area-inset-top)"}}>
        <div style={{padding:"12px 20px",paddingLeft:"max(20px, env(safe-area-inset-left))",paddingRight:"max(20px, env(safe-area-inset-right))",display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div style={{fontSize:13,color:"#fff",letterSpacing:4}}>PIXEL WARDROBE</div>
        </div>
        <div style={{display:"flex",borderTop:"2px solid #333"}}>
          {[["wardrobe","[A] CLOSET"],["outfit","[B] OUTFIT"],["saved","[C] SAVED"]].map(([id,label])=>(
            <div key={id} className={`px-tab ${activeTab===id?"active":""}`} onClick={()=>{setActiveTab(id);setEditMode(false);setSelectedItems(new Set());setSearchQuery("");setSavedSearchQuery("");setSavedTagFilter("all");setSavedEditMode(false);setSelectedOutfits(new Set());setOutfitTags("");}}>{label}</div>
          ))}
        </div>
      </header>

      <main style={{maxWidth:860,margin:"0 auto",padding:"14px 10px",paddingBottom:"calc(80px + env(safe-area-inset-bottom))",overflowX:"hidden"}}>

        {/* ══ WARDROBE ══ */}
        {activeTab==="wardrobe" && (
          <div>
            {/* Search bar */}
            <div style={{position:"relative",marginBottom:8}}>
              <input className="px-input"
                placeholder="SEARCH BY NAME OR TAG..."
                value={searchQuery}
                onChange={e=>setSearchQuery(e.target.value)}
                style={{fontSize:7,padding:"10px 36px 10px 12px",letterSpacing:1}}/>
              {searchQuery && (
                <button onClick={()=>setSearchQuery("")}
                  style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",
                    background:"none",border:"none",cursor:"pointer",
                    fontFamily:"'Press Start 2P',monospace",fontSize:10,color:"#888",padding:0}}>
                  ×
                </button>
              )}
            </div>
            {/* Row 1: ALL, TOPS, BOTTOMS, OUTER */}
            <div style={{display:"flex",gap:6,marginBottom:6}}>
              {["all","top","bottom","outerwear"].map(catId=>{
                const cat=CATEGORIES.find(c=>c.id===catId);
                return (
                  <div key={catId} className={`px-chip ${filterCat===catId?"active":""}`}
                    style={{flex:1,textAlign:"center",whiteSpace:"nowrap"}}
                    onClick={()=>setFilterCat(catId)}>
                    {cat.icon} {cat.label}
                    {catId!=="all"&&<span style={{marginLeft:4,opacity:.6}}>({clothes.filter(c=>c.category===catId).length})</span>}
                  </div>
                );
              })}
            </div>
            {/* Row 2: SHOES, ACCESSORY, EDIT */}
            <div style={{display:"flex",gap:6,marginBottom:14,alignItems:"center"}}>
              {["shoes","accessory"].map(catId=>{
                const cat=CATEGORIES.find(c=>c.id===catId);
                return (
                  <div key={catId} className={`px-chip ${filterCat===catId?"active":""}`}
                    style={{flex:1,textAlign:"center",whiteSpace:"nowrap"}}
                    onClick={()=>setFilterCat(catId)}>
                    {cat.icon} {cat.label}
                    <span style={{marginLeft:4,opacity:.6}}>({clothes.filter(c=>c.category===catId).length})</span>
                  </div>
                );
              })}
              {editMode && selectedItems.size>0 ? (
                <div style={{flex:1,display:"flex",gap:6,alignSelf:"center"}}>
                  <button className="px-btn" style={{flex:1,fontSize:6,padding:"7px 6px",textAlign:"center"}}
                    onClick={()=>setSelectedItems(new Set())}>
                    CANCEL
                  </button>
                  <button className="px-btn" style={{flex:1,fontSize:6,padding:"7px 6px",textAlign:"center",background:"#ff3333",borderColor:"#ff3333"}}
                    onClick={()=>setConfirmDeleteBulk(true)}>
                    DEL {selectedItems.size}
                  </button>
                </div>
              ) : (
                <button className={`px-chip ${editMode?"active":""}`}
                  style={{flex:1,textAlign:"center"}}
                  onClick={()=>{setEditMode(p=>!p);setSelectedItems(new Set());}}>
                  {editMode?"✕ DONE":"✎ EDIT"}
                </button>
              )}
            </div>
            {clothes.length===0 ? (
              <div style={{textAlign:"center",padding:"40px 20px",border:"2px dashed #ccc"}}>
                <div style={{fontSize:28,marginBottom:12}}>◻</div>
                <div style={{fontSize:9,color:"#999",letterSpacing:2,marginBottom:6}}>CLOSET IS EMPTY</div>
                <div style={{fontSize:7,color:"#bbb",marginBottom:24,letterSpacing:1}}>GET STARTED IN 3 STEPS</div>
                <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:24,textAlign:"left"}}>
                  {[
                    ["01","ADD ITEM","PRESS [+] AND UPLOAD A PHOTO OF YOUR CLOTHING"],
                    ["02","BUILD OUTFIT","GO TO [B] OUTFIT AND SELECT ITEMS FROM CLOSET"],
                    ["03","SAVE OUTFIT","NAME YOUR OUTFIT AND PRESS ▶ SAVE"],
                  ].map(([num,title,desc])=>(
                    <div key={num} style={{display:"flex",gap:12,alignItems:"flex-start",
                      border:"2px solid #e8e8e8",padding:"10px 12px",background:"#fafafa"}}>
                      <div style={{fontFamily:"'Press Start 2P',monospace",fontSize:8,color:"#000",
                        flexShrink:0,width:24,paddingTop:2}}>{num}</div>
                      <div>
                        <div style={{fontFamily:"'Press Start 2P',monospace",fontSize:7,
                          letterSpacing:1,marginBottom:4}}>{title}</div>
                        <div style={{fontFamily:"'Press Start 2P',monospace",fontSize:5,
                          color:"#888",letterSpacing:1,lineHeight:2}}>{desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <button className="px-btn" style={{fontSize:8,padding:"12px 20px",letterSpacing:2}}
                  onClick={()=>setShowUpload(true)}>[+] ADD FIRST ITEM</button>
              </div>
            ) : filtered.length===0 ? (
              <div style={{textAlign:"center",padding:"40px 20px",border:"2px dashed #ccc"}}>
                <div style={{fontSize:22,marginBottom:12}}>◻</div>
                <div style={{fontSize:8,color:"#999",letterSpacing:2,marginBottom:8}}>NO ITEMS FOUND</div>
                <div style={{fontSize:6,color:"#bbb",letterSpacing:1}}>
                  {searchQuery ? `NO RESULTS FOR "${searchQuery.toUpperCase()}"` : `NO ${filterCat.toUpperCase()} YET`}
                </div>
              </div>
            ) : (
              <div className="closet-grid">
                {filtered.map(item=>{
                  const isSelected = selectedItems.has(item.id);
                  return (
                    <div key={item.id} className="px-card"
                      style={{position:"relative",outline:isSelected?"3px solid #000":"none",outlineOffset:2}}
                      onClick={()=>{
                        if(editMode){
                          setSelectedItems(prev=>{
                            const next=new Set(prev);
                            next.has(item.id)?next.delete(item.id):next.add(item.id);
                            return next;
                          });
                        } else {
                          setViewItem(item);
                        }
                      }}>
                      {/* Fixed 119×119 square — fits 3 per row on iPhone 16 Pro (393px) */}
                      <div style={{width:"100%",height:119,background:item.img?"#000":(item.color||"#000"),borderBottom:"2px solid #000",overflow:"hidden",position:"relative",flexShrink:0}}>
                        {item.img
                          ? <img src={item.img} alt={item.name} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain"}}/>
                          : <span style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28}}>{EMOJI_MAP[item.category]||"👕"}</span>
                        }
                      </div>
                      {editMode && (
                        <div style={{position:"absolute",top:8,right:8,width:20,height:20,
                          background:isSelected?"#000":"#fff",border:"2px solid #000",
                          display:"flex",alignItems:"center",justifyContent:"center",
                          fontSize:12,color:"#fff",boxShadow:"2px 2px 0 #000"}}>
                          {isSelected?"✓":""}
                        </div>
                      )}
                      {/* Fixed height label */}
                      <div style={{height:34,padding:"0 8px",display:"flex",alignItems:"center",overflow:"hidden"}}>
                        <p style={{fontSize:7,letterSpacing:1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",width:"100%"}}>
                          {item.name.toUpperCase()}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ══ OUTFIT ══ */}
        {activeTab==="outfit" && (
          <div style={{display:"flex",flexDirection:"column",gap:10}}>

            {/* ── MOOD BOARD section ── */}
            <div style={{flexShrink:0}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:"2px solid #000",paddingBottom:5,marginBottom:8}}>
                <div style={{fontSize:8,letterSpacing:2}}>▶ MOOD BOARD</div>
                {(() => {
                  const hasAnything = outfit.top||outfit.outerwear||outfit.bottom||outfit.shoes||(outfit.accessory||[]).length>0;
                  return (
                    <button onClick={()=>setShowMoodBoard(true)} disabled={!hasAnything}
                      style={{fontFamily:"'Press Start 2P',monospace",fontSize:6,letterSpacing:1,
                        background:hasAnything?"#000":"#999",color:"#fff",
                        border:`2px solid ${hasAnything?"#000":"#999"}`,padding:"4px 8px",
                        cursor:hasAnything?"pointer":"not-allowed",
                        boxShadow:hasAnything?"2px 2px 0 #555":"none",
                        opacity:hasAnything?1:0.5}}>
                      ⛶ EXPAND
                    </button>
                  );
                })()}
              </div>

              {(() => {
                const b = {
                  top: outfit.top, outerwear: outfit.outerwear,
                  bottom: outfit.bottom, shoes: outfit.shoes,
                  acc: outfit.accessory||[]
                };
                const hasAnything = b.top||b.outerwear||b.bottom||b.shoes||b.acc.length>0;

                const deselect = (key, accId) => {
                  if (key === "accessory") {
                    setOutfit(p=>({...p, accessory: (p.accessory||[]).filter(a=>a.id!==accId)}));
                  } else {
                    setOutfit(p=>({...p, [key]: null}));
                  }
                };

                const SlotImg = ({item, slotKey, accId}) => item ? (
                  <div onClick={()=>deselect(slotKey, accId)}
                    style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",overflow:"hidden"}}
                    title={`Remove ${item.name}`}>
                    {item.img
                      ? <img src={item.img} alt={item.name||""} style={{maxWidth:"100%",maxHeight:"100%",objectFit:"contain",display:"block"}}/>
                      : <span style={{fontSize:22}}>{EMOJI_MAP[item.category]||"👕"}</span>
                    }
                    <div className="deselect-x">✕</div>
                  </div>
                ) : null;

                /* Enforce square: use paddingBottom trick so height = width exactly */
                const boardStyle = {
                  background:"#000",
                  width:"56.7%",
                  margin:"0 auto",
                  border:"2px solid #222",
                  position:"relative",
                  paddingBottom:"56.7%",
                  boxSizing:"border-box",
                  overflow:"hidden",
                };

                if (!hasAnything) return (
                  <div style={boardStyle}>
                    <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                      <div style={{textAlign:"center"}}>
                        <div style={{fontSize:18,color:"#333",marginBottom:8}}>◻</div>
                        <div style={{fontSize:7,color:"#444",letterSpacing:2,lineHeight:2}}>SELECT ITEMS<br/>FROM CLOSET ↓</div>
                      </div>
                    </div>
                  </div>
                );

                return (
                  <div style={boardStyle}>
                    <div style={{position:"absolute",inset:8,display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                      {/* LEFT: Top + Bottom */}
                      <div style={{display:"flex",flexDirection:"column",gap:6}}>
                        <div style={{flex:"0 0 38%",position:"relative"}}>
                          <SlotImg item={b.top} slotKey="top"/>
                        </div>
                        <div style={{flex:1,position:"relative"}}>
                          <SlotImg item={b.bottom} slotKey="bottom"/>
                        </div>
                      </div>
                      {/* RIGHT: Outer + Accs + Shoes */}
                      {(() => {
                        const hasOuter=!!b.outerwear, hasShoes=!!b.shoes, acc=b.acc;
                        const rows=[];
                        if (acc.length===0) {
                          if (hasOuter) rows.push({type:"single",item:b.outerwear,slotKey:"outerwear"});
                          if (hasShoes) rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true,shoesOnly:!hasOuter});
                        } else if (acc.length===1) {
                          if (hasOuter) rows.push({type:"single",item:b.outerwear,slotKey:"outerwear",outerAcc1:!hasShoes?true:false});
                          rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,accSingle:true,accSingleOnly:!hasOuter&&!hasShoes,accInOuter1:hasOuter&&!hasShoes,noOuterAcc1Shoes:!hasOuter&&hasShoes});
                          if (hasShoes) rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true});
                        } else if (acc.length===2) {
                          if (hasOuter) rows.push({type:"single",item:b.outerwear,slotKey:"outerwear"});
                          if (!hasOuter&&!hasShoes) {
                            rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,acc2Only:true});
                            rows.push({type:"single",item:acc[1],slotKey:"accessory",accId:acc[1].id,acc2Only:true});
                          } else if (hasOuter&&!hasShoes) {
                            rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,outerAcc2:true});
                            rows.push({type:"single",item:acc[1],slotKey:"accessory",accId:acc[1].id,outerAcc2:true});
                          } else if (!hasOuter&&hasShoes) {
                            rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,noOuterAcc2Shoes:true});
                            rows.push({type:"single",item:acc[1],slotKey:"accessory",accId:acc[1].id,noOuterAcc2Shoes:true});
                            rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true});
                          } else {
                            rows.push({type:"pair",left:acc[0],right:acc[1]});
                            if (hasShoes) rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true});
                          }
                        } else if (acc.length===3) {
                          if (hasOuter) rows.push({type:"single",item:b.outerwear,slotKey:"outerwear",outerFixed:true,acc3:true});
                          if (!hasOuter&&!hasShoes) {
                            rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,acc3Only:true});
                            rows.push({type:"single",item:acc[1],slotKey:"accessory",accId:acc[1].id,acc3Only:true});
                            rows.push({type:"single",item:acc[2],slotKey:"accessory",accId:acc[2].id,acc3Only:true});
                          } else if (hasOuter&&!hasShoes) {
                            rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,outerAcc3:true});
                            rows.push({type:"pair",left:acc[1],right:acc[2],outerAcc3Pair:true});
                          } else {
                            rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,acc3Single:true,noOuterAcc3Shoes:!hasOuter&&hasShoes});
                            rows.push({type:"pair",left:acc[1],right:acc[2],acc3:true,noOuterAcc3Shoes:!hasOuter&&hasShoes});
                            if (hasShoes) rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true,acc3:true,noOuterAcc3ShoesBottom:!hasOuter&&hasShoes});
                          }
                        }
                        const isAcc3 = acc.length===3;
                        const isAccSingleOnly = acc.length===1 && !hasOuter && !hasShoes;
                        const isAcc2Only = acc.length===2 && !hasOuter && !hasShoes;
                        const isOuterAcc1NoShoes = hasOuter && acc.length===1 && !hasShoes;
                        const isOuterAcc2NoShoes = hasOuter && acc.length===2 && !hasShoes;
                        const isOuterAcc3NoShoes = hasOuter && acc.length===3 && !hasShoes;
                        const isNoOuterAcc1Shoes = !hasOuter && acc.length===1 && hasShoes;
                        const isNoOuterAcc2Shoes = !hasOuter && acc.length===2 && hasShoes;
                        const isNoOuterAcc3Shoes = !hasOuter && acc.length===3 && hasShoes;
                        const isShoesOnly = !hasOuter && acc.length===0 && hasShoes;
                        return (
                          <div style={{display:"flex",flexDirection:"column",
                            gap: isAcc3&&!hasOuter&&!hasShoes?0:isAcc3&&isNoOuterAcc3Shoes?10:isAcc2Only?15:isOuterAcc3NoShoes?0:isNoOuterAcc1Shoes||isNoOuterAcc2Shoes?15:6,
                            justifyContent: isAcc3&&!isNoOuterAcc3Shoes?"space-between":isAccSingleOnly||isAcc2Only||isNoOuterAcc1Shoes||isNoOuterAcc2Shoes||isShoesOnly?"center":isOuterAcc1NoShoes||isOuterAcc3NoShoes?"space-between":"flex-start",
                            paddingTop: isOuterAcc1NoShoes?2:0,
                            paddingBottom: isOuterAcc1NoShoes?15:0,
                            height: (isAcc3||isAccSingleOnly||isAcc2Only||isOuterAcc1NoShoes||isOuterAcc3NoShoes||isNoOuterAcc1Shoes||isNoOuterAcc2Shoes||isShoesOnly)?"100%":undefined,
                            boxSizing:"border-box"}}>
                            {rows.map((row,i)=>{
                              if (row.type==="single") return (
                                <div key={i} style={{position:"relative",minHeight:0,
                                  height: row.acc3&&row.bottom ? 40
                                        : row.bottom ? 55
                                        : row.acc3Single&&row.noOuterAcc3Shoes ? 57.5
                                        : row.acc3Single ? 27.5
                                        : row.accSingleOnly ? 70
                                        : row.acc2Only ? 70
                                        : row.accInOuter1 ? 62
                                        : row.outerAcc1 ? 110
                                        : row.outerAcc2 ? 45
                                        : row.outerAcc3 ? 46.5
                                        : row.noOuterAcc1Shoes ? 65
                                        : row.noOuterAcc2Shoes ? 55
                                        : row.accSingle ? 55
                                        : row.outerFixed ? 82
                                        : undefined,
                                  flex:  row.acc3Only ? 1
                                        : row.acc2Only ? "0 0 70px"
                                        : row.accSingleOnly ? "none"
                                        : row.accInOuter1 ? "0 0 62px"
                                        : row.outerAcc1 ? "0 0 110px"
                                        : row.outerAcc2 ? "0 0 45px"
                                        : row.outerAcc3 ? "0 0 46.5px"
                                        : row.noOuterAcc1Shoes ? "0 0 65px"
                                        : row.noOuterAcc2Shoes ? "0 0 55px"
                                        : row.noOuterAcc3ShoesBottom ? "0 0 60px"
                                        : row.acc3||row.acc3Single||row.outerFixed ? "none"
                                        : row.bottom ? "0 0 55px"
                                        : row.accSingle ? "0 0 55px"
                                        : 1,
                                  marginTop: row.bottom&&!isAcc3&&!isNoOuterAcc1Shoes&&!isNoOuterAcc2Shoes&&!isShoesOnly?"auto":0}}>
                                  <SlotImg item={row.item} slotKey={row.slotKey} accId={row.accId}/>
                                </div>
                              );
                              return (
                                <div key={i} style={{
                                  flex: row.acc3Only ? 1 : row.outerAcc3Pair ? "0 0 46.5px" : row.acc3&&row.noOuterAcc3Shoes?"0 0 57.5px":row.acc3?"0 0 27.5px":"0 0 45px",
                                  height: row.acc3Only ? undefined : row.outerAcc3Pair ? 46.5 : row.acc3&&row.noOuterAcc3Shoes?57.5:row.acc3?27.5:45,
                                  display:"grid",gridTemplateColumns:"1fr 1fr",gap:4,minHeight:0}}>
                                  {[row.left,row.right].map((item,j)=>(
                                    <div key={j} style={{position:"relative"}}
                                      onClick={()=>item&&deselect("accessory",item.id)}>
                                      {item?.img
                                        ? <img src={item.img} alt={item.name||""} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain"}}/>
                                        : item ? <span style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>{EMOJI_MAP.accessory}</span> : null
                                      }
                                      {item && <div className="deselect-x" style={{cursor:"pointer"}}>✕</div>}
                                    </div>
                                  ))}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Name + Tags + Clear row */}
            <div style={{display:"flex",flexDirection:"column",gap:6,flexShrink:0}}>
              <div style={{display:"flex",gap:6,alignItems:"stretch"}}>
                <input className="px-input" placeholder="OUTFIT NAME..." value={outfitName}
                  onChange={e=>setOutfitName(e.target.value)}
                  style={{fontSize:6,flex:1,padding:"8px 10px"}}/>
                <input className="px-input" placeholder="TAGS (CASUAL, WORK...)" value={outfitTags}
                  onChange={e=>setOutfitTags(e.target.value)}
                  style={{fontSize:6,flex:1,padding:"8px 10px"}}/>
                <button className="px-btn-inv" onClick={()=>{setOutfit({top:null,bottom:null,shoes:null,outerwear:null,accessory:[]});setOutfitName("");setOutfitTags("");}}
                  style={{fontSize:6,padding:"8px 12px",whiteSpace:"nowrap"}}>✕ CLEAR</button>
              </div>
            </div>

            {/* ── FROM CLOSET section — fixed row heights, no dead space ── */}
            <div style={{display:"flex",flexDirection:"column"}}>
              <div style={{fontSize:7,letterSpacing:2,borderBottom:"2px solid #000",paddingBottom:4,marginBottom:4}}>▶ FROM CLOSET</div>

              {clothes.length===0
                ? <div style={{fontSize:7,color:"#ccc",textAlign:"center",padding:20}}>NO ITEMS YET</div>
                : <div style={{display:"flex",flexDirection:"column"}}>
                    {["top","bottom","outerwear","shoes","accessory"].map((catId)=>{
                      const cat=CATEGORIES.find(c=>c.id===catId);
                      const items=clothes.filter(c=>c.category===catId);
                      const ROW_H = 31;
                      return (
                        <div key={catId} style={{borderBottom:"1px dashed #e0e0e0",paddingBottom:6,marginBottom:4}}>
                          {/* Label */}
                          <div style={{height:20,display:"flex",alignItems:"center",gap:4}}>
                            <span style={{fontSize:6,color:"#888",letterSpacing:1}}>{cat.icon} {cat.label}</span>
                            {items.length>0&&<span style={{fontSize:6,color:"#aaa"}}>({items.length})</span>}
                          </div>
                          {/* Items row — fixed height squares */}
                          <div style={{height:ROW_H,display:"flex",gap:4,flexWrap:"nowrap",overflowX:"auto",alignItems:"stretch"}}>
                            {items.length===0
                              ? <span style={{fontSize:6,color:"#ccc",letterSpacing:1,alignSelf:"center"}}>EMPTY</span>
                              : items.map(item=>{
                                  const sel = item.category==="accessory"
                                    ? (outfit.accessory||[]).some(a=>a.id===item.id)
                                    : outfit[item.category]?.id===item.id;
                                  return (
                                    <div key={item.id} onClick={()=>addToOutfit(item)} title={item.name}
                                      style={{width:ROW_H,height:ROW_H,flexShrink:0,cursor:"pointer",position:"relative",
                                        border:sel?"3px solid #000":"2px solid #ddd",
                                        boxShadow:sel?"2px 2px 0 #000":"none"}}>
                                      <ImgBox item={item} style={{width:"100%",height:"100%"}}/>
                                      {sel&&<div style={{position:"absolute",bottom:0,right:0,background:"#000",color:"#fff",fontSize:5,padding:"1px 3px"}}>✓</div>}
                                    </div>
                                  );
                                })
                            }
                          </div>
                        </div>
                      );
                    })}
                  </div>
              }
            </div>

          </div>
        )}

        {/* ══ SAVED ══ */}
        {activeTab==="saved" && (
          <div>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12,borderBottom:"2px solid #000",paddingBottom:8}}>
              <div style={{fontSize:8,letterSpacing:2}}>▶ SAVED OUTFITS — {String(savedOutfits.length).padStart(2,"0")} FILES</div>
              {savedOutfits.length>0 && (
                savedEditMode && selectedOutfits.size>0 ? (
                  <div style={{display:"flex",gap:6}}>
                    <button className="px-chip" style={{fontSize:6,padding:"6px 10px"}}
                      onClick={()=>setSelectedOutfits(new Set())}>CANCEL</button>
                    <button className="px-btn" style={{fontSize:6,padding:"6px 10px",background:"#ff3333",borderColor:"#ff3333"}}
                      onClick={()=>setConfirmDeleteOutfitsBulk(true)}>DEL {selectedOutfits.size}</button>
                  </div>
                ) : (
                  <button className={`px-chip ${savedEditMode?"active":""}`}
                    style={{fontSize:6}}
                    onClick={()=>{setSavedEditMode(p=>!p);setSelectedOutfits(new Set());}}>
                    {savedEditMode?"✕ DONE":"✎ EDIT"}
                  </button>
                )
              )}
            </div>
            {/* Search bar */}
            {savedOutfits.length>0 && (
              <div style={{position:"relative",marginBottom:8}}>
                <input className="px-input"
                  placeholder="SEARCH NAME OR TAG..."
                  value={savedSearchQuery}
                  onChange={e=>setSavedSearchQuery(e.target.value)}
                  style={{fontSize:7,padding:"10px 36px 10px 12px",letterSpacing:1}}/>
                {savedSearchQuery && (
                  <button onClick={()=>setSavedSearchQuery("")}
                    style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",
                      background:"none",border:"none",cursor:"pointer",
                      fontFamily:"'Press Start 2P',monospace",fontSize:10,color:"#888",padding:0}}>
                    ×
                  </button>
                )}
              </div>
            )}
            {/* Tag filter chips */}
            {savedOutfits.length>0 && (() => {
              const allTags = [...new Set(savedOutfits.flatMap(o=>o.tags||[]))].sort();
              if (allTags.length===0) return null;
              return (
                <div style={{display:"flex",gap:6,flexWrap:"nowrap",overflowX:"auto",marginBottom:14}}>
                  {["all",...allTags].map(tag=>(
                    <div key={tag} className={`px-chip ${savedTagFilter===tag?"active":""}`}
                      style={{fontSize:6,flexShrink:0}}
                      onClick={()=>setSavedTagFilter(tag)}>
                      {tag==="all"?"ALL":tag}
                    </div>
                  ))}
                </div>
              );
            })()}
            {(() => {
              let filtered = savedOutfits;
              if (savedSearchQuery.trim()) filtered = filtered.filter(o=>
                o.name.toLowerCase().includes(savedSearchQuery.trim().toLowerCase()) ||
                (o.tags||[]).some(t=>t.toLowerCase().includes(savedSearchQuery.trim().toLowerCase()))
              );
              if (savedTagFilter!=="all") filtered = filtered.filter(o=>(o.tags||[]).includes(savedTagFilter));
              if (savedOutfits.length===0) return (
                <div style={{textAlign:"center",padding:"60px 24px",border:"2px dashed #ccc"}}>
                  <div style={{fontSize:28,marginBottom:16}}>◻</div>
                  <div style={{fontSize:9,color:"#999",lineHeight:2.5}}>NO SAVED OUTFITS</div>
                  <div style={{fontSize:7,color:"#bbb"}}>GO TO [B] OUTFIT TO CREATE ONE</div>
                </div>
              );
              if (filtered.length===0) return (
                <div style={{textAlign:"center",padding:"40px 24px",border:"2px dashed #ccc"}}>
                  <div style={{fontSize:22,marginBottom:12}}>◻</div>
                  <div style={{fontSize:8,color:"#999",letterSpacing:2,marginBottom:8}}>NO OUTFITS FOUND</div>
                  <div style={{fontSize:6,color:"#bbb",letterSpacing:1}}>NO RESULTS FOR "{savedSearchQuery.toUpperCase()}"</div>
                </div>
              );
              return (
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:16}}>
                  {filtered.map(o=>{
                  const accessory = o.outfit.accessory;
                  const pieces = [
                    o.outfit.top, o.outfit.bottom, o.outfit.outerwear, o.outfit.shoes,
                    ...(Array.isArray(accessory) ? accessory : accessory ? [accessory] : [])
                  ].filter(Boolean);
                  const isSelected = selectedOutfits.has(o.id);
                  return (
                    <div key={o.id}
                      onClick={()=>{
                        if(savedEditMode){
                          setSelectedOutfits(prev=>{const n=new Set(prev);n.has(o.id)?n.delete(o.id):n.add(o.id);return n;});
                        } else {
                          setViewOutfit(o);
                        }
                      }}
                      style={{border:`2px solid ${isSelected?"#000":"#000"}`,padding:14,background:isSelected?"#f0f0f0":"#fff",
                        boxShadow:isSelected?"none":"4px 4px 0 #000",cursor:"pointer",
                        outline:isSelected?"3px solid #000":"none",outlineOffset:2,position:"relative"}}>
                      {savedEditMode && (
                        <div style={{position:"absolute",top:8,right:8,width:18,height:18,
                          border:"2px solid #000",background:isSelected?"#000":"#fff",
                          display:"flex",alignItems:"center",justifyContent:"center"}}>
                          {isSelected && <span style={{color:"#fff",fontSize:10}}>✓</span>}
                        </div>
                      )}
                      <div style={{display:"flex",gap:4,marginBottom:12,flexWrap:"wrap"}}>
                        {pieces.map(item=>(
                          <div key={item.id} style={{width:44,height:44,border:"1px solid #000"}}>
                            <ImgBox item={item} style={{width:"100%",height:"100%"}}/>
                          </div>
                        ))}
                      </div>
                      <div style={{fontSize:8,letterSpacing:1,marginBottom:4,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{o.name}</div>
                      <div style={{fontSize:7,color:"#888",marginBottom:(o.tags&&o.tags.length>0)?6:12}}>
                        {pieces.length} PCS · {new Date(o.createdAt).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"2-digit"}).toUpperCase()}
                      </div>
                      {(o.tags&&o.tags.length>0) && (
                        <div style={{display:"flex",gap:4,flexWrap:"nowrap",overflowX:"auto",marginBottom:10}}>
                          {o.tags.map(t=>(
                            <span key={t} style={{fontSize:5,border:"1px solid #ccc",padding:"2px 6px",color:"#888",letterSpacing:1,flexShrink:0}}>{t}</span>
                          ))}
                        </div>
                      )}
                      <div style={{display:"flex",gap:6}} onClick={e=>e.stopPropagation()}>
                        {!savedEditMode && <button className="px-btn" style={{flex:1,fontSize:7}}
                          onClick={()=>{setOutfit(o.outfit);setOutfitName(o.name);setOutfitTags((o.tags||[]).join(", "));setActiveTab("outfit");showToast("LOADED!");}}>LOAD</button>}
                        {!savedEditMode && <button className="px-btn-inv" style={{fontSize:7,padding:"8px 10px"}}
                          onClick={()=>{setOutfit(o.outfit);setOutfitName("");setActiveTab("outfit");showToast("COPIED!");}} title="Duplicate">COPY</button>}
                        {!savedEditMode && <button className="px-btn-inv" style={{fontSize:7,padding:"8px 10px"}}
                          onClick={()=>setConfirmDeleteOutfit({id:o.id,name:o.name})}>DEL</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
              );
            })()}
          </div>
        )}
      </main>

      {/* ══ VIEW OUTFIT MODAL ══ */}
      {viewOutfit && (
        <div className="modal-bg" onClick={()=>setViewOutfit(null)}
          style={{display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div className="modal" style={{maxWidth:340,width:"90%"}} onClick={e=>e.stopPropagation()}>
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:8,letterSpacing:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"calc(100% - 48px)"}}>■ {viewOutfit.name.toUpperCase()}</span>
              <button onClick={()=>setViewOutfit(null)}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <div style={{padding:20}}>
              <div style={{fontSize:7,color:"#888",letterSpacing:1,marginBottom:14,textAlign:"center"}}>
                {(() => {
                  const acc = viewOutfit.outfit.accessory;
                  const pieces = [viewOutfit.outfit.top,viewOutfit.outfit.bottom,viewOutfit.outfit.outerwear,viewOutfit.outfit.shoes,
                    ...(Array.isArray(acc)?acc:acc?[acc]:[])].filter(Boolean);
                  return `${pieces.length} PCS · ${new Date(viewOutfit.createdAt).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"2-digit"}).toUpperCase()}`;
                })()}
              </div>
              {/* Full mood board preview — reuse saved popup logic */}
              {(() => {
                const o = viewOutfit.outfit;
                const b = {
                  top:o.top, outerwear:o.outerwear, bottom:o.bottom, shoes:o.shoes,
                  acc:Array.isArray(o.accessory)?o.accessory:o.accessory?[o.accessory]:[]
                };
                const SlotImg = ({item}) => item ? (
                  <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>
                    {item.img
                      ? <img src={item.img} alt={item.name||""} style={{maxWidth:"100%",maxHeight:"100%",objectFit:"contain",display:"block"}}/>
                      : <span style={{fontSize:22}}>{EMOJI_MAP[item.category]||"👕"}</span>
                    }
                  </div>
                ) : null;
                const hasOuter=!!b.outerwear, hasShoes=!!b.shoes, acc=b.acc;
                const rows=[];
                if (acc.length===0) {
                  if (hasOuter) rows.push({type:"single",item:b.outerwear,outerFixed:true});
                  if (hasShoes) rows.push({type:"single",item:b.shoes,bottom:true,shoesOnly:!hasOuter});
                } else if (acc.length===1) {
                  if (hasOuter) rows.push({type:"single",item:b.outerwear,outerAcc1:!hasShoes,outerFixed:hasShoes});
                  rows.push({type:"single",item:acc[0],accSingle:true,accSingleOnly:!hasOuter&&!hasShoes,accInOuter1:hasOuter&&!hasShoes,noOuterAcc1Shoes:!hasOuter&&hasShoes});
                  if (hasShoes) rows.push({type:"single",item:b.shoes,bottom:true});
                } else if (acc.length===2) {
                  if (hasOuter) rows.push({type:"single",item:b.outerwear,outerFixed:hasShoes,outerAcc2:!hasShoes});
                  if (!hasOuter&&!hasShoes) {
                    rows.push({type:"single",item:acc[0],acc2Only:true});
                    rows.push({type:"single",item:acc[1],acc2Only:true});
                  } else if (hasOuter&&!hasShoes) {
                    rows.push({type:"single",item:acc[0],outerAcc2:true});
                    rows.push({type:"single",item:acc[1],outerAcc2:true});
                  } else if (!hasOuter&&hasShoes) {
                    rows.push({type:"single",item:acc[0],noOuterAcc2Shoes:true});
                    rows.push({type:"single",item:acc[1],noOuterAcc2Shoes:true});
                    rows.push({type:"single",item:b.shoes,bottom:true});
                  } else {
                    rows.push({type:"pair",left:acc[0],right:acc[1]});
                    if (hasShoes) rows.push({type:"single",item:b.shoes,bottom:true});
                  }
                } else if (acc.length===3) {
                  if (hasOuter) rows.push({type:"single",item:b.outerwear,outerFixed:true,acc3:true});
                  if (!hasOuter&&!hasShoes) {
                    rows.push({type:"single",item:acc[0],acc3Only:true});
                    rows.push({type:"single",item:acc[1],acc3Only:true});
                    rows.push({type:"single",item:acc[2],acc3Only:true});
                  } else if (hasOuter&&!hasShoes) {
                    rows.push({type:"single",item:acc[0],outerAcc3:true});
                    rows.push({type:"pair",left:acc[1],right:acc[2],outerAcc3Pair:true});
                  } else if (!hasOuter&&hasShoes) {
                    rows.push({type:"single",item:acc[0],acc3Single:true,noOuterAcc3Shoes:true});
                    rows.push({type:"pair",left:acc[1],right:acc[2],acc3:true,noOuterAcc3Shoes:true});
                    rows.push({type:"single",item:b.shoes,bottom:true,acc3:true,noOuterAcc3ShoesBottom:true});
                  } else {
                    rows.push({type:"single",item:acc[0],acc3Single:true});
                    rows.push({type:"pair",left:acc[1],right:acc[2],acc3:true});
                    rows.push({type:"single",item:b.shoes,bottom:true,acc3:true});
                  }
                }
                const isAcc3=acc.length===3, isAccSingleOnly=acc.length===1&&!hasOuter&&!hasShoes;
                const isAcc2Only=acc.length===2&&!hasOuter&&!hasShoes;
                const isOuterAcc1NoShoes=hasOuter&&acc.length===1&&!hasShoes;
                const isOuterAcc3NoShoes=hasOuter&&acc.length===3&&!hasShoes;
                const isNoOuterAcc1Shoes=!hasOuter&&acc.length===1&&hasShoes;
                const isNoOuterAcc2Shoes=!hasOuter&&acc.length===2&&hasShoes;
                const isNoOuterAcc3Shoes=!hasOuter&&acc.length===3&&hasShoes;
                const isShoesOnly=!hasOuter&&acc.length===0&&hasShoes;
                return (
                  <div style={{background:"#000",width:"100%",border:"2px solid #222",
                    position:"relative",paddingBottom:"100%",boxSizing:"border-box",overflow:"hidden",marginBottom:14}}>
                    <div style={{position:"absolute",inset:8,display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                      <div style={{display:"flex",flexDirection:"column",gap:6}}>
                        <div style={{flex:"0 0 38%",position:"relative"}}><SlotImg item={b.top}/></div>
                        <div style={{flex:1,position:"relative"}}><SlotImg item={b.bottom}/></div>
                      </div>
                      {rows.length===0 ? null : (
                        <div style={{display:"flex",flexDirection:"column",height:"100%",boxSizing:"border-box",
                          gap: isAcc3&&!hasOuter&&!hasShoes?0:isAcc3&&isNoOuterAcc3Shoes?"5.128%":isAcc2Only?"7.692%":isOuterAcc3NoShoes?0:isNoOuterAcc1Shoes||isNoOuterAcc2Shoes?"7.692%":"3.077%",
                          justifyContent: isAcc3&&!isNoOuterAcc3Shoes?"space-between":isAccSingleOnly||isAcc2Only||isNoOuterAcc1Shoes||isNoOuterAcc2Shoes||isShoesOnly?"center":isOuterAcc1NoShoes||isOuterAcc3NoShoes?"space-between":"flex-start",
                          paddingTop: isOuterAcc1NoShoes?"1.026%":0,
                          paddingBottom: isOuterAcc1NoShoes?"7.692%":0}}>
                          {rows.map((row,i)=>{
                            if (row.type==="single") return (
                              <div key={i} style={{position:"relative",minHeight:0,
                                flex: row.acc3Only?1:row.acc2Only?"0 0 35.897%":row.accSingleOnly?"0 0 35.897%":row.accInOuter1?"0 0 31.795%":row.outerAcc1?"0 0 56.41%":row.outerAcc2?"0 0 23.077%":row.outerAcc3?"0 0 23.846%":row.noOuterAcc1Shoes?"0 0 33.333%":row.noOuterAcc2Shoes?"0 0 28.205%":row.noOuterAcc3ShoesBottom?"0 0 30.769%":row.acc3&&row.bottom?"0 0 20.513%":row.bottom?"0 0 28.205%":row.acc3Single&&row.noOuterAcc3Shoes?"0 0 29.487%":row.acc3Single?"0 0 14.103%":row.accSingle?"0 0 28.205%":row.outerFixed?"0 0 42.051%":1,
                                marginTop: row.bottom&&!isAcc3&&!isNoOuterAcc1Shoes&&!isNoOuterAcc2Shoes&&!isShoesOnly?"auto":0}}>
                                <SlotImg item={row.item}/>
                              </div>
                            );
                            return (
                              <div key={i} style={{flex:row.acc3Only?1:row.outerAcc3Pair?"0 0 23.846%":row.acc3&&row.noOuterAcc3Shoes?"0 0 29.487%":row.acc3?"0 0 14.103%":"0 0 23.077%",display:"grid",gridTemplateColumns:"1fr 1fr",gap:4,minHeight:0}}>
                                {[row.left,row.right].map((item,j)=>(
                                  <div key={j} style={{position:"relative"}}>
                                    {item?.img
                                      ? <img src={item.img} alt={item.name||""} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain"}}/>
                                      : item ? <span style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>{EMOJI_MAP.accessory}</span> : null
                                    }
                                  </div>
                                ))}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
              <div style={{display:"flex",gap:8}}>
                <button className="px-btn" style={{flex:1,fontSize:7}}
                  onClick={()=>{setOutfit(viewOutfit.outfit);setOutfitName(viewOutfit.name);setOutfitTags((viewOutfit.tags||[]).join(", "));setActiveTab("outfit");setViewOutfit(null);showToast("LOADED!");}}>
                  ▶ LOAD
                </button>
                <button className="px-btn-inv" style={{fontSize:7,padding:"8px 10px"}}
                  onClick={()=>shareOutfit(viewOutfit)}>
                  ↑ SHARE
                </button>
                <button className="px-btn-inv" style={{fontSize:7,padding:"8px 10px"}}
                  onClick={()=>{setViewOutfit(null);setConfirmDeleteOutfit({id:viewOutfit.id,name:viewOutfit.name});}}>
                  DEL
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ FULLSCREEN MOOD BOARD MODAL ══ */}
      {showMoodBoard && (
        <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
          {/* Header */}
          <div style={{padding:"12px 16px",paddingTop:"calc(12px + env(safe-area-inset-top))",
            display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"2px solid #000",background:"#000",flexShrink:0}}>
            <div style={{fontFamily:"'Press Start 2P',monospace",fontSize:8,color:"#fff",letterSpacing:2}}>▶ MOOD BOARD</div>
            <button onClick={()=>setShowMoodBoard(false)}
              style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",
                fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 10px"}}>×</button>
          </div>
          {/* Board fills remaining screen */}
          <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:16,minHeight:0}}>
            {(() => {
              const b = {
                top:outfit.top, outerwear:outfit.outerwear,
                bottom:outfit.bottom, shoes:outfit.shoes,
                acc:outfit.accessory||[]
              };
              const hasAnything = b.top||b.outerwear||b.bottom||b.shoes||b.acc.length>0;
              const deselect = (key, accId) => {
                if (key==="accessory") setOutfit(p=>({...p,accessory:(p.accessory||[]).filter(a=>a.id!==accId)}));
                else setOutfit(p=>({...p,[key]:null}));
              };
              const slotImg = (item, slotKey, accId) => item ? (
                <div onClick={()=>deselect(slotKey,accId)}
                  style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",overflow:"hidden"}}>
                  {item.img
                    ? <img src={item.img} alt={item.name||""} style={{maxWidth:"100%",maxHeight:"100%",objectFit:"contain",display:"block"}}/>
                    : <span style={{fontSize:36}}>{EMOJI_MAP[item.category]||"👕"}</span>
                  }
                  <div className="deselect-x">✕</div>
                </div>
              ) : null;

              if (!hasAnything) return (
                <div style={{textAlign:"center"}}>
                  <div style={{fontSize:28,color:"#333",marginBottom:12}}>◻</div>
                  <div style={{fontFamily:"'Press Start 2P',monospace",fontSize:7,color:"#444",letterSpacing:2,lineHeight:2}}>
                    SELECT ITEMS<br/>FROM CLOSET ↓
                  </div>
                </div>
              );

              const hasOuter=!!b.outerwear, hasShoes=!!b.shoes, acc=b.acc;
              const rows=[];
              if(acc.length===0){
                if(hasOuter) rows.push({type:"single",item:b.outerwear,slotKey:"outerwear"});
                if(hasShoes) rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true,shoesOnly:!hasOuter});
              } else if(acc.length===1){
                if(hasOuter) rows.push({type:"single",item:b.outerwear,slotKey:"outerwear",outerAcc1:!hasShoes?true:false});
                rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,accSingle:true,accSingleOnly:!hasOuter&&!hasShoes,accInOuter1:hasOuter&&!hasShoes,noOuterAcc1Shoes:!hasOuter&&hasShoes});
                if(hasShoes) rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true});
              } else if(acc.length===2){
                if(hasOuter) rows.push({type:"single",item:b.outerwear,slotKey:"outerwear"});
                if(!hasOuter&&!hasShoes){
                  rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,acc2Only:true});
                  rows.push({type:"single",item:acc[1],slotKey:"accessory",accId:acc[1].id,acc2Only:true});
                } else if(hasOuter&&!hasShoes){
                  rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,outerAcc2:true});
                  rows.push({type:"single",item:acc[1],slotKey:"accessory",accId:acc[1].id,outerAcc2:true});
                } else if(!hasOuter&&hasShoes){
                  rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,noOuterAcc2Shoes:true});
                  rows.push({type:"single",item:acc[1],slotKey:"accessory",accId:acc[1].id,noOuterAcc2Shoes:true});
                  rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true});
                } else {
                  rows.push({type:"pair",left:acc[0],right:acc[1]});
                  if(hasShoes) rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true});
                }
              } else if(acc.length===3){
                if(hasOuter) rows.push({type:"single",item:b.outerwear,slotKey:"outerwear",outerFixed:true,acc3:true});
                if(!hasOuter&&!hasShoes){
                  rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,acc3Only:true});
                  rows.push({type:"single",item:acc[1],slotKey:"accessory",accId:acc[1].id,acc3Only:true});
                  rows.push({type:"single",item:acc[2],slotKey:"accessory",accId:acc[2].id,acc3Only:true});
                } else if(hasOuter&&!hasShoes){
                  rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,outerAcc3:true});
                  rows.push({type:"pair",left:acc[1],right:acc[2],outerAcc3Pair:true});
                } else {
                  rows.push({type:"single",item:acc[0],slotKey:"accessory",accId:acc[0].id,acc3Single:true,noOuterAcc3Shoes:!hasOuter&&hasShoes});
                  rows.push({type:"pair",left:acc[1],right:acc[2],acc3:true,noOuterAcc3Shoes:!hasOuter&&hasShoes});
                  if(hasShoes) rows.push({type:"single",item:b.shoes,slotKey:"shoes",bottom:true,acc3:true,noOuterAcc3ShoesBottom:!hasOuter&&hasShoes});
                }
              }

              return (
                <div style={{width:"100%",maxWidth:500,aspectRatio:"1/1",background:"#000",border:"2px solid #222",position:"relative",overflow:"hidden"}}>
                  <div style={{position:"absolute",inset:12,display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                    {/* LEFT */}
                    <div style={{display:"flex",flexDirection:"column",gap:8}}>
                      <div style={{flex:"0 0 38%",position:"relative"}}>{slotImg(b.top,"top")}</div>
                      <div style={{flex:1,position:"relative"}}>{slotImg(b.bottom,"bottom")}</div>
                    </div>
                    {/* RIGHT */}
                    {rows.length===0 ? null : (
                      <div style={{display:"flex",flexDirection:"column",
                        height:"100%",
                        boxSizing:"border-box",
                        gap: (acc.length===3&&!hasOuter&&!hasShoes)?0:(acc.length===3&&!hasOuter&&hasShoes)?"5.128%":(acc.length===2&&!hasOuter&&!hasShoes)?"7.692%":(hasOuter&&acc.length===3&&!hasShoes)?0:(!hasOuter&&acc.length===1&&hasShoes)||(!hasOuter&&acc.length===2&&hasShoes)?"7.692%":"3.077%",
                        justifyContent: (acc.length===3&&!(!hasOuter&&hasShoes))?"space-between":((acc.length===1&&!hasOuter&&!hasShoes)||(acc.length===2&&!hasOuter&&!hasShoes)||(!hasOuter&&acc.length===1&&hasShoes)||(!hasOuter&&acc.length===2&&hasShoes)||(!hasOuter&&acc.length===0&&hasShoes))?"center":((hasOuter&&acc.length===1&&!hasShoes)||(hasOuter&&acc.length===3&&!hasShoes))?"space-between":"flex-start",
                        paddingTop: (hasOuter&&acc.length===1&&!hasShoes)?"1.026%":0,
                        paddingBottom: (hasOuter&&acc.length===1&&!hasShoes)?"7.692%":0}}>
                        {rows.map((row,i)=>{
                          if(row.type==="single") return (
                            <div key={i} style={{position:"relative",minHeight:0,
                              flex:  row.acc3Only ? 1
                                    : row.acc2Only ? "0 0 35.897%"
                                    : row.accSingleOnly ? "0 0 35.897%"
                                    : row.accInOuter1 ? "0 0 31.795%"
                                    : row.outerAcc1 ? "0 0 56.41%"
                                    : row.outerAcc2 ? "0 0 23.077%"
                                    : row.outerAcc3 ? "0 0 23.846%"
                                    : row.noOuterAcc1Shoes ? "0 0 33.333%"
                                    : row.noOuterAcc2Shoes ? "0 0 28.205%"
                                    : row.noOuterAcc3ShoesBottom ? "0 0 30.769%"
                                    : row.acc3&&row.bottom ? "0 0 20.513%"
                                    : row.bottom ? "0 0 28.205%"
                                    : row.acc3Single&&row.noOuterAcc3Shoes ? "0 0 29.487%"
                                    : row.acc3Single ? "0 0 14.103%"
                                    : row.accSingle ? "0 0 28.205%"
                                    : row.outerFixed ? "0 0 42.051%"
                                    : 1,
                              marginTop: row.bottom&&acc.length!==3&&!(!hasOuter&&acc.length===1&&hasShoes)&&!(!hasOuter&&acc.length===2&&hasShoes)&&!(!hasOuter&&acc.length===0&&hasShoes)?"auto":0}}>
                              {slotImg(row.item,row.slotKey,row.accId)}
                            </div>
                          );
                          return (
                            <div key={i} style={{
                              flex: row.acc3Only ? 1 : row.outerAcc3Pair ? "0 0 23.846%" : row.acc3&&row.noOuterAcc3Shoes?"0 0 29.487%":row.acc3?"0 0 14.103%":"0 0 23.077%",
                              display:"grid",gridTemplateColumns:"1fr 1fr",gap:4,minHeight:0}}>
                              {[row.left,row.right].map((item,j)=>(
                                <div key={j} style={{position:"relative"}} onClick={()=>item&&deselect("accessory",item.id)}>
                                  {item?.img
                                    ? <img src={item.img} alt={item.name||""} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain"}}/>
                                    : item ? <span style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20}}>{EMOJI_MAP.accessory}</span> : null
                                  }
                                  {item&&<div className="deselect-x" style={{cursor:"pointer"}}>✕</div>}
                                </div>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
          {/* Bottom — outfit name + save */}
          <div style={{padding:"12px 16px",paddingBottom:"calc(12px + env(safe-area-inset-bottom))",
            borderTop:"2px solid #e0e0e0",background:"#fff",flexShrink:0,display:"flex",flexDirection:"column",gap:8}}>
            <div style={{fontFamily:"'Press Start 2P',monospace",fontSize:5,color:"#aaa",letterSpacing:1,textAlign:"center"}}>
              TAP ITEM TO REMOVE
            </div>
            <div style={{display:"flex",gap:8}}>
              <input className="px-input" placeholder="OUTFIT NAME..."
                value={outfitName} onChange={e=>setOutfitName(e.target.value)}
                style={{flex:1,fontSize:6,padding:"10px 10px"}}/>
              <input className="px-input" placeholder="TAGS..."
                value={outfitTags} onChange={e=>setOutfitTags(e.target.value)}
                style={{flex:1,fontSize:6,padding:"10px 10px"}}/>
              <button className="px-btn" style={{fontSize:7,padding:"10px 14px",whiteSpace:"nowrap",letterSpacing:1}}
                onClick={()=>{
                  const pieces = [outfit.outerwear,outfit.top,outfit.bottom,outfit.shoes,...(outfit.accessory||[])].filter(Boolean);
                  if(pieces.length<2){ showToast("! SELECT 2+ ITEMS","err"); return; }
                  const name = outfitName.trim()||`OUTFIT_${String(savedOutfits.length+1).padStart(3,"0")}`;
                  const tags = outfitTags.split(",").map(t=>t.trim().toUpperCase()).filter(Boolean);
                  const o = {id:Date.now().toString(),name,tags,outfit:{...outfit},createdAt:new Date().toISOString()};
                  const updated=[o,...savedOutfits];
                  setSavedOutfits(updated);
                  setOutfitName("");
                  setOutfitTags("");
                  setOutfit({top:null,bottom:null,shoes:null,outerwear:null,accessory:[]});
                  saveOutfits(updated);
                  setShowMoodBoard(false);
                  showToast("OUTFIT SAVED!","ok");
                }}>
                ▶ SAVE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ UPLOAD MODAL ══ */}
      {showUpload && (
        <div className="modal-bg" onClick={e=>{if(e.target===e.currentTarget){setShowUpload(false);resetUpload();}}}>
          <div className="modal">
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:9,letterSpacing:2}}>■ ADD NEW ITEM</span>
              <button onClick={()=>{setShowUpload(false);resetUpload();}}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <div style={{padding:20,display:"flex",flexDirection:"column",gap:14}}>

              {/* ── Image upload ── */}
              {!originalImg ? (
                <div className="upload-zone" onClick={()=>fileRef.current.click()}>
                  <div style={{fontSize:28,marginBottom:10}}>▣</div>
                  <p style={{fontSize:8,color:"#555",letterSpacing:1}}>CLICK TO UPLOAD PHOTO</p>
                </div>
              ) : (
                <div>
                  <div style={{border:"2px solid #000",background:"#000",height:220,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",position:"relative"}}>
                    <img src={originalImg} style={{maxWidth:"100%",maxHeight:"100%",objectFit:"contain"}}/>
                  </div>
                  <button onClick={resetUpload}
                    style={{width:"100%",background:"none",border:"1px solid #ccc",cursor:"pointer",padding:"7px",fontSize:7,fontFamily:"'Press Start 2P',monospace",letterSpacing:1,color:"#888",marginTop:6}}>
                    ↩ CHANGE IMAGE
                  </button>
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleFile}/>

              {/* fields */}
              <div>
                <div style={{fontSize:7,color:"#888",letterSpacing:2,marginBottom:6}}>NAME <span style={{color:"#bbb"}}>(OPTIONAL)</span></div>
                <input className="px-input" placeholder="AUTO-GENERATED IF BLANK..." value={newItem.name}
                  onChange={e=>setNewItem(p=>({...p,name:e.target.value}))}/>
              </div>
              <div>
                <div style={{fontSize:7,color:"#888",letterSpacing:2,marginBottom:6}}>CATEGORY</div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6}}>
                  {CATEGORIES.filter(c=>c.id!=="all").map(c=>(
                    <div key={c.id}
                      onClick={()=>setNewItem(p=>({...p,category:c.id}))}
                      className={newItem.category===c.id?"px-chip active":"px-chip"}
                      style={{fontSize:6,textAlign:"center"}}>
                      {c.icon} {c.label}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div style={{fontSize:7,color:"#888",letterSpacing:2,marginBottom:6}}>TAGS (COMMA SEPARATED)</div>
                <input className="px-input" placeholder="CASUAL, FORMAL, SUMMER..." value={newItem.tags}
                  onChange={e=>setNewItem(p=>({...p,tags:e.target.value}))}/>
              </div>
              <button className="px-btn" onClick={handleAdd} disabled={!originalImg}
                style={{padding:"14px",fontSize:9,letterSpacing:2}}>
                ▶ ADD TO WARDROBE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ VIEW ITEM MODAL ══ */}
      {viewItem && (
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&(setViewItem(null),setEditingItem(null))}>
          <div className="modal" style={{maxWidth:"100%",width:"100%",margin:0,borderRadius:0,position:"fixed",bottom:0,left:0,right:0}}>
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:8,letterSpacing:2}}>
                {CATEGORIES.find(c=>c.id===viewItem.category)?.icon} {CATEGORIES.find(c=>c.id===viewItem.category)?.label}
              </span>
              <button onClick={()=>{setViewItem(null);setEditingItem(null);}}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <ImgBox item={viewItem} style={{height:260,borderBottom:"2px solid #000"}}/>
            <div style={{padding:18}}>
              {editingItem ? (
                /* ── EDIT MODE ── */
                <div style={{display:"flex",flexDirection:"column",gap:12}}>
                  <div>
                    <div style={{fontSize:7,color:"#888",letterSpacing:2,marginBottom:6}}>NAME</div>
                    <input className="px-input" value={editingItem.name}
                      onChange={e=>setEditingItem(p=>({...p,name:e.target.value}))}
                      placeholder={viewItem.name}/>
                  </div>
                  <div>
                    <div style={{fontSize:7,color:"#888",letterSpacing:2,marginBottom:6}}>CATEGORY</div>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6}}>
                      {CATEGORIES.filter(c=>c.id!=="all").map(c=>(
                        <div key={c.id}
                          onClick={()=>setEditingItem(p=>({...p,category:c.id}))}
                          className={editingItem.category===c.id?"px-chip active":"px-chip"}
                          style={{fontSize:6,textAlign:"center"}}>
                          {c.icon} {c.label}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div style={{fontSize:7,color:"#888",letterSpacing:2,marginBottom:6}}>TAGS (COMMA SEPARATED)</div>
                    <input className="px-input" value={editingItem.tags}
                      onChange={e=>setEditingItem(p=>({...p,tags:e.target.value}))}
                      placeholder="CASUAL, FORMAL, SUMMER..."/>
                  </div>
                  <div style={{display:"flex",gap:8}}>
                    <button className="px-btn" style={{flex:1,fontSize:8}} onClick={handleSaveEdit}>▶ SAVE</button>
                    <button className="px-btn-inv" style={{fontSize:8}} onClick={()=>setEditingItem(null)}>✕ CANCEL</button>
                  </div>
                </div>
              ) : (
                /* ── VIEW MODE ── */
                <>
                  <div style={{fontSize:10,letterSpacing:2,marginBottom:10}}>{viewItem.name.toUpperCase()}</div>
                  {(viewItem.tags||[]).length>0&&(
                    <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:14}}>
                      {(viewItem.tags||[]).map(t=>(
                        <span key={t} style={{fontSize:7,border:"1px solid #ccc",padding:"3px 8px",color:"#888"}}>#{t}</span>
                      ))}
                    </div>
                  )}
                  <div style={{display:"flex",gap:8}}>
                    <button className="px-btn" style={{flex:1,fontSize:8,whiteSpace:"nowrap"}} onClick={()=>{addToOutfit(viewItem);setViewItem(null);}}>
                      + ADD TO OUTFIT
                    </button>
                    <button className="px-btn-inv" style={{fontSize:8,whiteSpace:"nowrap"}}
                      onClick={()=>setEditingItem({name:viewItem.name, category:viewItem.category, tags:(viewItem.tags||[]).join(", ")})}>
                      ✎ EDIT
                    </button>
                    <button className="px-btn-inv" style={{fontSize:8}} onClick={()=>setConfirmDelete({id:viewItem.id,name:viewItem.name})}>DEL</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══ BLOCKED BY OUTFITS MODAL ══ */}
      {blockedByOutfits && (
        <div className="modal-bg" style={{display:"flex",alignItems:"center",justifyContent:"center"}}
          onClick={()=>setBlockedByOutfits(null)}>
          <div className="modal" style={{maxWidth:300,width:"88%"}} onClick={e=>e.stopPropagation()}>
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:8,letterSpacing:2}}>! CANNOT DELETE</span>
              <button onClick={()=>setBlockedByOutfits(null)}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <div style={{padding:20,display:"flex",flexDirection:"column",gap:12}}>
              <div style={{fontSize:7,letterSpacing:1,lineHeight:2,textAlign:"center"}}>
                ITEM IS IN USE
              </div>
              <div style={{fontSize:6,color:"#888",letterSpacing:1,lineHeight:2,textAlign:"center"}}>
                DELETE THESE OUTFITS FIRST:
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {blockedByOutfits.outfitNames.map((name,i)=>(
                  <div key={i} style={{fontSize:6,letterSpacing:1,border:"2px solid #000",padding:"6px 10px",textAlign:"center"}}>
                    ▶ {name.toUpperCase()}
                  </div>
                ))}
              </div>
              <button className="px-btn-inv" style={{fontSize:7,marginTop:4}}
                onClick={()=>{ setBlockedByOutfits(null); setActiveTab("saved"); }}>
                GO TO [C] SAVED ▶
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ CONFIRM BULK DELETE MODAL ══ */}
      {confirmDeleteBulk && (
        <div className="modal-bg" style={{display:"flex",alignItems:"center",justifyContent:"center"}}
          onClick={()=>setConfirmDeleteBulk(false)}>
          <div className="modal" style={{maxWidth:300,width:"88%"}} onClick={e=>e.stopPropagation()}>
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:8,letterSpacing:2}}>⚠ DELETE ITEMS</span>
              <button onClick={()=>setConfirmDeleteBulk(false)}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <div style={{padding:20,display:"flex",flexDirection:"column",gap:14}}>
              <div style={{fontSize:7,letterSpacing:1,lineHeight:2,textAlign:"center"}}>ARE YOU SURE?</div>
              <div style={{fontSize:6,color:"#888",letterSpacing:1,textAlign:"center",lineHeight:2}}>
                {selectedItems.size} ITEM{selectedItems.size>1?"S":""} WILL BE REMOVED
              </div>
              <div style={{display:"flex",gap:8}}>
                <button className="px-btn-inv" style={{flex:1,fontSize:7}}
                  onClick={()=>setConfirmDeleteBulk(false)}>✕ CANCEL</button>
                <button className="px-btn" style={{flex:1,fontSize:7,background:"#000"}}
                  onClick={()=>{
                    const used = getOutfitsUsingItems(selectedItems);
                    if (used.length > 0) { setConfirmDeleteBulk(false); setBlockedByOutfits({outfitNames: used.map(o=>o.name)}); return; }
                    handleBulkDelete(); setConfirmDeleteBulk(false);
                  }}>
                  ▶ DELETE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ CONFIRM DELETE MODAL ══ */}
      {confirmDelete && (
        <div className="modal-bg" style={{display:"flex",alignItems:"center",justifyContent:"center"}}
          onClick={()=>setConfirmDelete(null)}>
          <div className="modal" style={{maxWidth:300,width:"88%"}} onClick={e=>e.stopPropagation()}>
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:8,letterSpacing:2}}>⚠ DELETE ITEM</span>
              <button onClick={()=>setConfirmDelete(null)}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <div style={{padding:20,display:"flex",flexDirection:"column",gap:14}}>
              <div style={{fontSize:7,letterSpacing:1,lineHeight:2,textAlign:"center"}}>
                ARE YOU SURE?
              </div>
              <div style={{fontSize:6,color:"#888",letterSpacing:1,textAlign:"center",lineHeight:2}}>
                "{confirmDelete.name.toUpperCase()}"<br/>WILL BE REMOVED
              </div>
              <div style={{display:"flex",gap:8}}>
                <button className="px-btn-inv" style={{flex:1,fontSize:7}}
                  onClick={()=>setConfirmDelete(null)}>✕ CANCEL</button>
                <button className="px-btn" style={{flex:1,fontSize:7,background:"#000"}}
                  onClick={()=>{
                    const used = getOutfitsUsingItem(confirmDelete.id);
                    if (used.length > 0) { setConfirmDelete(null); setBlockedByOutfits({outfitNames: used.map(o=>o.name)}); return; }
                    handleDelete(confirmDelete.id); setConfirmDelete(null);
                  }}>
                  ▶ DELETE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ CONFIRM BULK DELETE OUTFITS MODAL ══ */}
      {confirmDeleteOutfitsBulk && (
        <div className="modal-bg" style={{display:"flex",alignItems:"center",justifyContent:"center"}}
          onClick={()=>setConfirmDeleteOutfitsBulk(false)}>
          <div className="modal" style={{maxWidth:300,width:"88%"}} onClick={e=>e.stopPropagation()}>
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:8,letterSpacing:2}}>⚠ DELETE OUTFITS</span>
              <button onClick={()=>setConfirmDeleteOutfitsBulk(false)}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <div style={{padding:20,display:"flex",flexDirection:"column",gap:14}}>
              <div style={{fontSize:7,letterSpacing:1,lineHeight:2,textAlign:"center"}}>ARE YOU SURE?</div>
              <div style={{fontSize:6,color:"#888",letterSpacing:1,textAlign:"center",lineHeight:2}}>
                {selectedOutfits.size} OUTFIT{selectedOutfits.size>1?"S":""} WILL BE REMOVED
              </div>
              <div style={{display:"flex",gap:8}}>
                <button className="px-btn-inv" style={{flex:1,fontSize:7}}
                  onClick={()=>setConfirmDeleteOutfitsBulk(false)}>✕ CANCEL</button>
                <button className="px-btn" style={{flex:1,fontSize:7}}
                  onClick={()=>{ handleBulkDeleteOutfits(); setConfirmDeleteOutfitsBulk(false); }}>
                  ▶ DELETE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ CONFIRM DELETE OUTFIT MODAL ══ */}
      {confirmDeleteOutfit && (
        <div className="modal-bg" style={{display:"flex",alignItems:"center",justifyContent:"center"}}
          onClick={()=>setConfirmDeleteOutfit(null)}>
          <div className="modal" style={{maxWidth:300,width:"88%"}} onClick={e=>e.stopPropagation()}>
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:8,letterSpacing:2}}>⚠ DELETE OUTFIT</span>
              <button onClick={()=>setConfirmDeleteOutfit(null)}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <div style={{padding:20,display:"flex",flexDirection:"column",gap:14}}>
              <div style={{fontSize:7,letterSpacing:1,lineHeight:2,textAlign:"center"}}>ARE YOU SURE?</div>
              <div style={{fontSize:6,color:"#888",letterSpacing:1,textAlign:"center",lineHeight:2}}>
                "{confirmDeleteOutfit.name.toUpperCase()}"<br/>WILL BE REMOVED
              </div>
              <div style={{display:"flex",gap:8}}>
                <button className="px-btn-inv" style={{flex:1,fontSize:7}}
                  onClick={()=>setConfirmDeleteOutfit(null)}>✕ CANCEL</button>
                <button className="px-btn" style={{flex:1,fontSize:7,background:"#000"}}
                  onClick={()=>{ deleteOutfit(confirmDeleteOutfit.id); setConfirmDeleteOutfit(null); }}>
                  ▶ DELETE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast&&<div className={`toast ${toast.type}`}>{toast.msg}</div>}

      {/* ══ SAVED OUTFIT POPUP ══ */}
      {savedModal && (
        <div className="modal-bg" onClick={()=>setSavedModal(null)}
          style={{display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div className="modal" style={{maxWidth:340,width:"90%"}} onClick={e=>e.stopPropagation()}>
            <div style={{background:"#000",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"3px solid #000"}}>
              <span style={{color:"#fff",fontSize:8,letterSpacing:2}}>■ OUTFIT SAVED!</span>
              <button onClick={()=>setSavedModal(null)}
                style={{background:"none",border:"1px solid #555",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:10,padding:"4px 8px"}}>×</button>
            </div>
            <div style={{padding:20}}>
              <div style={{fontSize:9,letterSpacing:1,marginBottom:4,textAlign:"center",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{savedModal.name}</div>
              <div style={{fontSize:7,color:"#888",letterSpacing:1,marginBottom:16,textAlign:"center"}}>
                {new Date(savedModal.createdAt).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"2-digit"}).toUpperCase()}
              </div>
              {/* mini mood board — same layout as Mood Board */}
              {(() => {
                const o = savedModal.outfit;
                const b = {
                  top: o.top, outerwear: o.outerwear,
                  bottom: o.bottom, shoes: o.shoes,
                  acc: Array.isArray(o.accessory)?o.accessory:o.accessory?[o.accessory]:[]
                };
                const SlotImg = ({item}) => item ? (
                  <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>
                    {item.img
                      ? <img src={item.img} alt={item.name||""} style={{maxWidth:"100%",maxHeight:"100%",objectFit:"contain",display:"block"}}/>
                      : <span style={{fontSize:22}}>{EMOJI_MAP[item.category]||"👕"}</span>
                    }
                  </div>
                ) : null;
                const boardStyle = {
                  background:"#000", width:"100%", border:"2px solid #222",
                  position:"relative", paddingBottom:"100%",
                  boxSizing:"border-box", overflow:"hidden",
                };
                const hasOuter=!!b.outerwear, hasShoes=!!b.shoes, acc=b.acc;
                const rows=[];
                if (acc.length===0) {
                  if (hasOuter) rows.push({type:"single",item:b.outerwear,outerFixed:true});
                  if (hasShoes) rows.push({type:"single",item:b.shoes,bottom:true,shoesOnly:!hasOuter});
                } else if (acc.length===1) {
                  if (hasOuter) rows.push({type:"single",item:b.outerwear,outerAcc1:!hasShoes,outerFixed:hasShoes});
                  rows.push({type:"single",item:acc[0],accSingle:true,accSingleOnly:!hasOuter&&!hasShoes,accInOuter1:hasOuter&&!hasShoes,noOuterAcc1Shoes:!hasOuter&&hasShoes});
                  if (hasShoes) rows.push({type:"single",item:b.shoes,bottom:true});
                } else if (acc.length===2) {
                  if (hasOuter) rows.push({type:"single",item:b.outerwear,outerFixed:hasShoes,outerAcc2:!hasShoes});
                  if (!hasOuter&&!hasShoes) {
                    rows.push({type:"single",item:acc[0],acc2Only:true});
                    rows.push({type:"single",item:acc[1],acc2Only:true});
                  } else if (hasOuter&&!hasShoes) {
                    rows.push({type:"single",item:acc[0],outerAcc2:true});
                    rows.push({type:"single",item:acc[1],outerAcc2:true});
                  } else if (!hasOuter&&hasShoes) {
                    rows.push({type:"single",item:acc[0],noOuterAcc2Shoes:true});
                    rows.push({type:"single",item:acc[1],noOuterAcc2Shoes:true});
                    rows.push({type:"single",item:b.shoes,bottom:true});
                  } else {
                    rows.push({type:"pair",left:acc[0],right:acc[1]});
                    if (hasShoes) rows.push({type:"single",item:b.shoes,bottom:true});
                  }
                } else if (acc.length===3) {
                  if (hasOuter) rows.push({type:"single",item:b.outerwear,outerFixed:true,acc3:true});
                  if (!hasOuter&&!hasShoes) {
                    rows.push({type:"single",item:acc[0],acc3Only:true});
                    rows.push({type:"single",item:acc[1],acc3Only:true});
                    rows.push({type:"single",item:acc[2],acc3Only:true});
                  } else if (hasOuter&&!hasShoes) {
                    rows.push({type:"single",item:acc[0],outerAcc3:true});
                    rows.push({type:"pair",left:acc[1],right:acc[2],outerAcc3Pair:true});
                  } else if (!hasOuter&&hasShoes) {
                    rows.push({type:"single",item:acc[0],acc3Single:true,noOuterAcc3Shoes:true});
                    rows.push({type:"pair",left:acc[1],right:acc[2],acc3:true,noOuterAcc3Shoes:true});
                    rows.push({type:"single",item:b.shoes,bottom:true,acc3:true,noOuterAcc3ShoesBottom:true});
                  } else {
                    rows.push({type:"single",item:acc[0],acc3Single:true});
                    rows.push({type:"pair",left:acc[1],right:acc[2],acc3:true});
                    rows.push({type:"single",item:b.shoes,bottom:true,acc3:true});
                  }
                }
                const isAcc3 = acc.length===3;
                const isAccSingleOnly = acc.length===1&&!hasOuter&&!hasShoes;
                const isAcc2Only = acc.length===2&&!hasOuter&&!hasShoes;
                const isOuterAcc1NoShoes = hasOuter&&acc.length===1&&!hasShoes;
                const isOuterAcc3NoShoes = hasOuter&&acc.length===3&&!hasShoes;
                const isNoOuterAcc1Shoes = !hasOuter&&acc.length===1&&hasShoes;
                const isNoOuterAcc2Shoes = !hasOuter&&acc.length===2&&hasShoes;
                const isNoOuterAcc3Shoes = !hasOuter&&acc.length===3&&hasShoes;
                const isShoesOnly = !hasOuter&&acc.length===0&&hasShoes;
                return (
                  <div style={boardStyle}>
                    <div style={{position:"absolute",inset:8,display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                      <div style={{display:"flex",flexDirection:"column",gap:6}}>
                        <div style={{flex:"0 0 38%",position:"relative"}}><SlotImg item={b.top}/></div>
                        <div style={{flex:1,position:"relative"}}><SlotImg item={b.bottom}/></div>
                      </div>
                      {rows.length===0 ? null : (
                        <div style={{display:"flex",flexDirection:"column",height:"100%",boxSizing:"border-box",
                          gap: isAcc3&&!hasOuter&&!hasShoes?0:isAcc3&&isNoOuterAcc3Shoes?"5.128%":isAcc2Only?"7.692%":isOuterAcc3NoShoes?0:isNoOuterAcc1Shoes||isNoOuterAcc2Shoes?"7.692%":"3.077%",
                          justifyContent: isAcc3&&!isNoOuterAcc3Shoes?"space-between":isAccSingleOnly||isAcc2Only||isNoOuterAcc1Shoes||isNoOuterAcc2Shoes||isShoesOnly?"center":isOuterAcc1NoShoes||isOuterAcc3NoShoes?"space-between":"flex-start",
                          paddingTop: isOuterAcc1NoShoes?"1.026%":0,
                          paddingBottom: isOuterAcc1NoShoes?"7.692%":0}}>
                          {rows.map((row,i)=>{
                            if (row.type==="single") return (
                              <div key={i} style={{position:"relative",minHeight:0,
                                flex: row.acc3Only ? 1
                                    : row.acc2Only ? "0 0 35.897%"
                                    : row.accSingleOnly ? "0 0 35.897%"
                                    : row.accInOuter1 ? "0 0 31.795%"
                                    : row.outerAcc1 ? "0 0 56.41%"
                                    : row.outerAcc2 ? "0 0 23.077%"
                                    : row.outerAcc3 ? "0 0 23.846%"
                                    : row.noOuterAcc1Shoes ? "0 0 33.333%"
                                    : row.noOuterAcc2Shoes ? "0 0 28.205%"
                                    : row.noOuterAcc3ShoesBottom ? "0 0 30.769%"
                                    : row.acc3&&row.bottom ? "0 0 20.513%"
                                    : row.bottom ? "0 0 28.205%"
                                    : row.acc3Single&&row.noOuterAcc3Shoes ? "0 0 29.487%"
                                    : row.acc3Single ? "0 0 14.103%"
                                    : row.accSingle ? "0 0 28.205%"
                                    : row.outerFixed ? "0 0 42.051%"
                                    : 1,
                                marginTop: row.bottom&&!isAcc3&&!isNoOuterAcc1Shoes&&!isNoOuterAcc2Shoes&&!isShoesOnly?"auto":0}}>
                                <SlotImg item={row.item}/>
                              </div>
                            );
                            return (
                              <div key={i} style={{
                                flex: row.acc3Only?1:row.outerAcc3Pair?"0 0 23.846%":row.acc3&&row.noOuterAcc3Shoes?"0 0 29.487%":row.acc3?"0 0 14.103%":"0 0 23.077%",
                                display:"grid",gridTemplateColumns:"1fr 1fr",gap:4,minHeight:0}}>
                                {[row.left,row.right].map((item,j)=>(
                                  <div key={j} style={{position:"relative"}}>
                                    {item?.img
                                      ? <img src={item.img} alt={item.name||""} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain"}}/>
                                      : item ? <span style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>{EMOJI_MAP.accessory}</span> : null
                                    }
                                  </div>
                                ))}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
              <button className="px-btn" style={{width:"100%",marginTop:14,fontSize:8}}
                onClick={()=>setSavedModal(null)}>OK ▶</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Bottom Action Bar ── */}
      <div className="add-item-fab">
        <div style={{display:"flex",gap:6,width:"100%",maxWidth:560}}>
          <button className="px-btn" style={{flex:1,fontSize:8,padding:"14px",boxShadow:"4px 4px 0 #555",letterSpacing:2}}
            onClick={()=>setShowUpload(true)}>
            [+] ADD ITEM
          </button>
          {activeTab==="outfit" && (
            <button className="px-btn" onClick={saveOutfit}
              style={{flex:1,fontSize:8,padding:"14px",boxShadow:"4px 4px 0 #555",letterSpacing:2}}>
              ▶ SAVE
            </button>
          )}
        </div>
      </div>


    </div>
  );
}
