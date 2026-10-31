import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const socket = window.io ? io() : null;
const sceneHost = document.getElementById("scene");
const loading = document.getElementById("sceneLoading");
const sceneError = document.getElementById("sceneError");
let scene, camera, renderer, controls, incenseCount = 1;
let incenseGroup, flowerGroup, candleGroup, smokeParticles = [];
let audioContext = null, soundEnabled = false;
const offeringsCache = [];
const typeLabels = { incense: "Đã thắp hương", flower: "Đã dâng hoa", candle: "Đã thắp nến", prayer: "Lời nguyện" };

function mat(color, roughness=.7, metalness=0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
function box(parent, x,y,z, sx,sy,sz, material, bevel=false) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz), material);
  mesh.position.set(x,y,z); parent.add(mesh); return mesh;
}
function cylinder(parent,x,y,z,rt,rb,h,material,segments=32) {
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),material);
  mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function sphere(parent,x,y,z,r,material,scale=[1,1,1]) {
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(r,20,16),material);
  mesh.position.set(x,y,z);mesh.scale.set(...scale);parent.add(mesh);return mesh;
}
function lathe(parent, points, material, x=0,y=0,z=0) {
  const geo=new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(p[0],p[1])),48);
  const mesh=new THREE.Mesh(geo,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function createRoof(parent,x,z,width,depth,y,material) {
  const roof = new THREE.Group(); roof.position.set(x,y,z); parent.add(roof);
  const slab=box(roof,0,0,0,width,.22,depth,material);
  slab.rotation.z=-.04;
  const eave=box(roof,0,-.09,0,width*1.08,.12,depth*1.08,mat("#6d241b"));
  eave.position.y=-.08;
  // Upturned roof corners and layered ridge
  for(const sx of [-1,1]) for(const sz of [-1,1]){
    const tip=sphere(roof,sx*width*.51,.06,sz*depth*.51,.13,mat("#a94c2d"),[1,.65,1]);
    const beam=cylinder(roof,sx*width*.43,.08,sz*depth*.43,.035,.035,.42,mat("#a94c2d"),10);
    beam.rotation.z=sx*.45; beam.rotation.x=sz*.45;
  }
  box(roof,0,.16,0,width*.7,.1,.12,mat("#d4a95e"));
  return roof;
}
function buildTemple() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color("#17120f");
  scene.fog = new THREE.Fog("#17120f", 13, 29);
  camera = new THREE.PerspectiveCamera(42, sceneHost.clientWidth/sceneHost.clientHeight, .1, 100);
  camera.position.set(0,5.5,12.5);
  renderer = new THREE.WebGLRenderer({antialias:true, alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  renderer.setSize(sceneHost.clientWidth,sceneHost.clientHeight);
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
  sceneHost.appendChild(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.target.set(0,2.1,0);controls.enableDamping=true;controls.dampingFactor=.055;
  controls.minDistance=7;controls.maxDistance=19;controls.maxPolarAngle=Math.PI*.48;
  controls.minPolarAngle=.48;controls.autoRotate=true;controls.autoRotateSpeed=.28;

  scene.add(new THREE.HemisphereLight("#e8cfa7","#21150f",2.0));
  const moon=new THREE.DirectionalLight("#d9c6a2",2.2);moon.position.set(-5,9,7);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);scene.add(moon);
  const warm=new THREE.PointLight("#ffb65d",70,18);warm.position.set(0,4,3);scene.add(warm);
  const fill=new THREE.PointLight("#d88a43",28,15);fill.position.set(0,2,-5);scene.add(fill);

  const floorMat=mat("#3b2a1d"), wood=mat("#512c20"), woodLight=mat("#75402a"), gold=mat("#c39a52",.35,.65), wall=mat("#a85a38"), roofMat=mat("#30221a"), dark=mat("#241812");
  // Courtyard base
  const ground=box(scene,0,-.28,0,22,.5,22,floorMat);ground.receiveShadow=true;
  const platform=box(scene,0,.08,-1.1,10,.28,7,mat("#6d4930"));platform.receiveShadow=true;
  for(let i=-4;i<=4;i++) box(scene,i*.9,.24,2.2,.78,.05,.78,mat(i%2?"#806043":"#92714b"));
  // Rear temple hall
  box(scene,0,2.15,-3.1,8.6,4.1,.55,wall);
  box(scene,0,4.25,-3.08,9,.18,.8,wood);
  for(let x of [-3.7,-2.5,-1.25,0,1.25,2.5,3.7]){
    box(scene,x,2.05,-2.72,.2,3.8,.22,wood);
    box(scene,x,2.05,-2.58,.07,3.5,.04,gold);
  }
  // Door panels
  for(let x of [-1.05,1.05]){
    box(scene,x,1.8,-2.78,1.85,2.9,.08,dark);
    box(scene,x,1.8,-2.7,1.65,2.7,.035,woodLight);
    box(scene,x,1.8,-2.66,.055,2.5,.035,gold);
    box(scene,x,1.8,-2.66,1.5,.055,.035,gold);
    sphere(scene,x+(x<0?.58:-.58),1.8,-2.58,.07,gold);
  }
  // Pillars and roof tiers
  for(let x of [-4.35,4.35]) for(let z of [-4.7,-1.2,2.2]){
    cylinder(scene,x,1.8,z,.18,.22,3.6,wood,16);
    cylinder(scene,x,3.62,z,.26,.26,.16,gold,16);
    box(scene,x,.15,z,.62,.3,.62,dark);
  }
  createRoof(scene,0,-3.0,10.2,6.2,4.55,roofMat);
  createRoof(scene,0,-3.0,7.6,4.9,5.05,mat("#492b20"));
  // Roof ridge decorative crest
  cylinder(scene,0,5.3,-3,.09,.09,7.8,gold,12).rotation.z=Math.PI/2;
  for(let x of [-3.8,-2.5,-1.25,0,1.25,2.5,3.8]){
    sphere(scene,x,5.45,-3,.12,gold,[1,.7,1]);
  }
  // Side lantern stands
  for(let x of [-5.2,5.2]){
    box(scene,x,.55,-.2,.55,1.1,.55,wood);
    box(scene,x,1.25,-.2,.9,.12,.9,gold);
    const lantern=box(scene,x,1.8,-.2,.62,.8,.62,mat("#bd7540",.3));
    lantern.material.emissive=new THREE.Color("#a64b1e");lantern.material.emissiveIntensity=.45;
    box(scene,x,2.25,-.2,.8,.12,.8,wood);
    const bulb=new THREE.PointLight("#ff9c43",9,5);bulb.position.set(x,1.8,-.2);scene.add(bulb);
  }
  // Buddha-like serene statue silhouette, stylized original geometry
  const statue=new THREE.Group();statue.position.set(0,1.0,-2.05);scene.add(statue);
  const bronze=mat("#c59b5b",.45,.45);
  // lotus pedestal
  cylinder(statue,0,.22,0,.82,.92,.35,gold);
  cylinder(statue,0,.47,0,.58,.72,.2,mat("#9d713c"));
  // seated body and head
  sphere(statue,0,1.05,0,.65,bronze,[1.05,1.05,.72]);
  sphere(statue,0,1.8,-.03,.38,bronze,[.9,1.1,.85]);
  sphere(statue,0,2.32,-.03,.28,bronze,[.9,1.05,.9]);
  // ushnisha and facial calm features
  sphere(statue,0,2.61,-.03,.13,bronze,[.9,1.1,.9]);
  sphere(statue,-.12,2.36,.205,.025,dark,[1,.7,.5]);sphere(statue,.12,2.36,.205,.025,dark,[1,.7,.5]);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(.72,.045,12,64),gold);halo.position.set(0,2.0,-.45);statue.add(halo);
  // altar table
  box(scene,0,.88,.1,5.5,.25,1.5,woodLight);
  for(let x of [-2.25,-.8,.8,2.25]) box(scene,x,.43,.1,.18,.9,.18,wood);
  box(scene,0,1.05,.1,5.65,.08,1.6,gold);
  // Incense burner and sticks
  incenseGroup=new THREE.Group();incenseGroup.position.set(0,1.1,.35);scene.add(incenseGroup);
  lathe(incenseGroup,[[.18,0],[.42,.08],[.52,.2],[.48,.28],[.36,.34],[.32,.42],[.27,.45],[.2,.42],[.16,.3],[.18,0]],mat("#b77a3e",.3,.65),0,0,0);
  cylinder(incenseGroup,0,.46,0,.19,.19,.08,gold);
  const stickMat=mat("#a36a39");
  for(let i=-1;i<=1;i++){
    const stick=cylinder(incenseGroup,i*.13,.98,0,.018,.018,1.05,stickMat,8);
    stick.rotation.z=i*.06;
    const ember=sphere(incenseGroup,i*.13,1.51,0,.035,mat("#ff8c35"),[1,.8,1]);
    ember.material.emissive=new THREE.Color("#ff4c12");ember.material.emissiveIntensity=1.5;
  }
  // Smoke particle sprites as translucent soft spheres
  const smokeMat=new THREE.MeshBasicMaterial({color:"#d8d1c3",transparent:true,opacity:.13,depthWrite:false});
  for(let i=0;i<18;i++){
    const p=sphere(incenseGroup,(Math.random()-.5)*.18,1.7+Math.random()*1.8,(Math.random()-.5)*.12,.07+Math.random()*.07,smokeMat,[.8,1.5,.8]);
    p.userData={phase:Math.random()*Math.PI*2,baseY:p.position.y};
    smokeParticles.push(p);
  }
  // Offering flower bowls left/right
  flowerGroup=new THREE.Group();flowerGroup.position.set(-1.8,1.15,.25);scene.add(flowerGroup);
  makeFlower(flowerGroup,0,0,0);
  // second floral arrangement on other side
  const flowers2=new THREE.Group();flowers2.position.set(1.8,1.15,.25);scene.add(flowers2);makeFlower(flowers2,0,0,0);
  // candles
  candleGroup=new THREE.Group();scene.add(candleGroup);
  makeCandle(candleGroup,-2.3,1.18,.8);makeCandle(candleGroup,2.3,1.18,.8);
  // Steps and path
  for(let i=0;i<3;i++) box(scene,0,.12+i*.03,3.2+i*.65,5.5-i*.5,.18,1.1-i*.08,mat("#71533a"));
  // Bonsai and lotus pools
  for(let x of [-7,7]){
    cylinder(scene,x,.18,-1.5,.75,.8,.35,mat("#3d2a1c"));
    cylinder(scene,x,.35,-1.5,.62,.62,.08,mat("#52654a"));
    cylinder(scene,x,.75,-1.5,.08,.1,.8,wood);
    sphere(scene,x,.95,-1.5,.72,mat("#34503a"),[.9,1.15,.9]);
    for(let j=0;j<5;j++) sphere(scene,x+(Math.random()-.5)*.8,1.15+Math.random()*.5,-1.5+(Math.random()-.5)*.6,.12,mat("#637a4a"));
  }
  // floating dust lights
  const dustGeo=new THREE.BufferGeometry(), dust=[];
  for(let i=0;i<180;i++) dust.push((Math.random()-.5)*18,Math.random()*7-0.2,(Math.random()-.5)*15-1);
  dustGeo.setAttribute("position",new THREE.Float32BufferAttribute(dust,3));
  const dustPoints=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:"#e4bc78",size:.035,transparent:true,opacity:.65}));
  scene.add(dustPoints);scene.userData.dust=dustPoints;
  window.addEventListener("resize",onResize);
  animate();
  loading.hidden=true;
}
function makeFlower(parent,x,y,z){
  const bowl=lathe(parent,[[.1,0],[.3,.06],[.34,.2],[.25,.27],[.1,.29],[.1,0]],mat("#9d4d38",.35,.25),x,y,z);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const petal=sphere(parent,x+Math.cos(a)*.25,y+.52,z+Math.sin(a)*.25,.16,mat(i%2?"#e5b4a2":"#d58d82"),[1,.42,.65]);
    petal.rotation.y=-a;
  }
  sphere(parent,x,y+.52,z,.13,mat("#e7c36e"));
}
function makeCandle(parent,x,y,z){
  const group=new THREE.Group();group.position.set(x,y,z);parent.add(group);
  cylinder(group,0,.25,0,.11,.12,.5,mat("#e5d2ad"));
  const flame=sphere(group,0,.58,0,.09,mat("#ff9b37"),[.7,1.6,.7]);
  flame.material.emissive=new THREE.Color("#ff7a1c");flame.material.emissiveIntensity=1.4;
  const light=new THREE.PointLight("#ff9b43",2.2,3);light.position.set(0,.65,0);group.add(light);
  group.userData.flame=flame;group.userData.light=light;
}
function onResize(){
  if(!renderer||!camera)return;
  const w=sceneHost.clientWidth,h=sceneHost.clientHeight;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);
}
const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const t=clock.getElapsedTime();
  if(controls)controls.update();
  smokeParticles.forEach(p=>{
    const phase=(t*.22+p.userData.phase)%(Math.PI*2);
    p.position.y=p.userData.baseY+(phase/(Math.PI*2))*1.1;
    p.position.x=Math.sin(phase*1.3+p.userData.phase)*.12;
    p.material.opacity=.08+Math.max(0,Math.sin(phase))*.08;
    const s=.7+(phase/(Math.PI*2))*.9;p.scale.set(.8*s,1.5*s,.8*s);
  });
  if(candleGroup)candleGroup.children.forEach((g,i)=>{if(g.userData.flame){g.userData.flame.scale.y=1.5+Math.sin(t*8+i)*.18;g.userData.light.intensity=2+Math.sin(t*9+i)*.35;}});
  if(scene?.userData.dust)scene.userData.dust.rotation.y=t*.008;
  if(renderer)renderer.render(scene,camera);
}
try{buildTemple();}catch(err){console.error(err);loading.hidden=true;sceneError.hidden=false;}

document.getElementById("enterBtn").addEventListener("click",()=>document.getElementById("temple").scrollIntoView({behavior:"smooth"}));
document.getElementById("resetView").addEventListener("click",()=>{if(!camera)return;camera.position.set(0,5.5,12.5);controls.target.set(0,2.1,0);controls.update();});
document.getElementById("zoomIn").addEventListener("click",()=>{if(controls)camera.position.multiplyScalar(.9);});
document.getElementById("zoomOut").addEventListener("click",()=>{if(controls)camera.position.multiplyScalar(1.1);});
document.querySelectorAll(".choice").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".choice").forEach(b=>b.classList.remove("active"));btn.classList.add("active");incenseCount=Number(btn.dataset.count);
}));

const dialog=document.getElementById("offeringDialog");
let pendingType="incense";
const modalConfig={
 incense:["♨","Dâng một nén hương","Nguyện lòng thành theo làn khói, gửi đến người bạn luôn tưởng nhớ."],
 flower:["✿","Dâng một đóa hoa","Một đóa hoa thanh khiết thay lời tri ân và kính dâng."],
 candle:["♨","Thắp một ngọn nến","Nguyện ánh sáng nhỏ soi đường cho những điều bình an."]
};
function openOffering(type){
  pendingType=type;
  const c=modalConfig[type];
  document.getElementById("modalSymbol").textContent=c[0];
  document.getElementById("modalTitle").textContent=c[1];
  document.getElementById("modalDescription").textContent=c[2];
  document.getElementById("offeringName").value=document.getElementById("visitorName").value;
  document.getElementById("offeringDedication").value="";
  dialog.showModal();
}
document.querySelectorAll(".action-btn").forEach(btn=>btn.addEventListener("click",()=>openOffering(btn.dataset.action)));
document.getElementById("writePrayer").addEventListener("click",()=>{document.getElementById("prayerMessage").focus();document.getElementById("prayerForm").scrollIntoView({behavior:"smooth",block:"center"});});

function toast(message,isError=false){
  const el=document.getElementById("toast");el.textContent=message;el.style.color=isError?"#e59a83":"#d7bd88";
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.textContent="",4500);
}
function sendOffering(type,name,dedication,message="",done=()=>{}){
  if(!socket){toast("Chưa kết nối máy chủ. Hãy tải lại trang.",true);return;}
  socket.timeout(7000).emit("offering:create",{type,name:name||"Khách thập phương",dedication,message},(err,result)=>{
    if(err){toast("Máy chủ chưa phản hồi. Hãy thử lại.",true);return;}
    if(!result?.ok){toast(result?.message||"Không gửi được. Hãy thử lại.",true);return;}
    toast("Đã gửi thành công. Cảm ơn tấm lòng của bạn.");
    done(result.item);
  });
}
document.getElementById("confirmOffering").addEventListener("click",()=>{
  const name=document.getElementById("offeringName").value.trim()||"Khách thập phương";
  const dedication=document.getElementById("offeringDedication").value.trim();
  sendOffering(pendingType,name,dedication,"",()=>dialog.close());
});
document.getElementById("prayerMessage").addEventListener("input",e=>document.getElementById("charCount").textContent=`${e.target.value.length}/240`);
document.getElementById("prayerForm").addEventListener("submit",e=>{
  e.preventDefault();
  const message=document.getElementById("prayerMessage").value.trim();
  if(!message){toast("Bạn hãy viết lời nguyện trước khi gửi.",true);return;}
  sendOffering("prayer",document.getElementById("visitorName").value.trim()||"Khách thập phương",document.getElementById("dedication").value.trim(),message,()=>{
    document.getElementById("prayerMessage").value="";document.getElementById("charCount").textContent="0/240";
  });
});

function escapeHTML(value){
  return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function timeAgo(iso){
  const diff=Math.max(0,Date.now()-new Date(iso).getTime());
  if(diff<60000)return "Vừa xong";
  if(diff<3600000)return `${Math.floor(diff/60000)} phút trước`;
  if(diff<86400000)return `${Math.floor(diff/3600000)} giờ trước`;
  return new Date(iso).toLocaleDateString("vi-VN");
}
function renderFeed(items){
  const list=document.getElementById("feedList");
  document.getElementById("feedCount").textContent=`${items.length} lời gửi gắm gần đây`;
  if(!items.length){list.innerHTML='<div class="empty-state">Chưa có lời nguyện nào. Bạn có thể là người đầu tiên gửi một điều lành.</div>';return;}
  list.innerHTML=items.slice(0,40).map(item=>{
    const initials=escapeHTML((item.name||"K").trim().slice(0,1).toUpperCase());
    const msg=item.message?`<p class="feed-message">${escapeHTML(item.message)}</p>`:"";
    const dedication=item.dedication?`<div class="feed-tag">TƯỞNG NHỚ: ${escapeHTML(item.dedication)}</div>`:"";
    return `<article class="feed-item"><div class="feed-avatar">${initials}</div><div class="feed-content"><div class="feed-meta"><b>${escapeHTML(item.name||"Khách thập phương")}</b><time>${timeAgo(item.createdAt)}</time></div><div class="feed-tag">${typeLabels[item.type]||"Đã gửi lời nguyện"}</div>${dedication}${msg}</div></article>`;
  }).join("");
}
function addItem(item){
  if(!item)return;
  offeringsCache.unshift(item);
  const seen=new Set();const unique=offeringsCache.filter(x=>{if(seen.has(x.id))return false;seen.add(x.id);return true;}).slice(0,40);
  offeringsCache.length=0;offeringsCache.push(...unique);renderFeed(offeringsCache);
}
if(socket){
  socket.on("connect",()=>{document.getElementById("onlineCount").textContent="Đang kết nối cộng đồng";});
  socket.on("disconnect",()=>{document.getElementById("onlineCount").textContent="Đang kết nối lại...";});
  socket.on("community:init",items=>{offeringsCache.length=0;offeringsCache.push(...items);renderFeed(offeringsCache);});
  socket.on("community:new",addItem);
  socket.on("community:count",count=>{document.getElementById("onlineCount").textContent=`${count} lượt kết nối`;});
}else{
  document.getElementById("onlineCount").textContent="Chế độ ngoại tuyến";
  fetch("/api/offerings").then(r=>r.json()).then(items=>{offeringsCache.push(...items);renderFeed(offeringsCache);}).catch(()=>renderFeed([]));
}

// Optional gentle bell tone; no audio is played until visitor explicitly enables it.
document.getElementById("soundBtn").addEventListener("click",()=>{
  soundEnabled=!soundEnabled;
  const btn=document.getElementById("soundBtn");
  btn.innerHTML=soundEnabled?'♫ <span>Âm thanh: bật</span>':'♫ <span>Âm thanh</span>';
  if(soundEnabled){
    try{
      audioContext=audioContext||new (window.AudioContext||window.webkitAudioContext)();
      const osc=audioContext.createOscillator(),gain=audioContext.createGain();
      osc.type="sine";osc.frequency.setValueAtTime(660,audioContext.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440,audioContext.currentTime+1.8);
      gain.gain.setValueAtTime(.0001,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.035,audioContext.currentTime+.04);gain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+2);
      osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+2);
    }catch(e){console.warn("Audio unavailable",e);}
  }
});
