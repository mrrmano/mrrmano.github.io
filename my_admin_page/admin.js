(() => {
  const API = window.ADMIN_API_BASE || "";
  const $ = (selector) => document.querySelector(selector);
  const loginScreen = $("#login-screen"), dashboard = $("#dashboard");
  const loginForm = $("#login-form"), loginStatus = $("#login-status");
  const editorContent = $("#editor-content"), saveStatus = $("#save-status");
  const sectionTitle = $("#section-title"), sectionKicker = $("#section-kicker");
  let token = sessionStorage.getItem("admin-session") || "";
  let content = null, activeSection = "home";
  const fields = {
    projects: [["title","Project title","text"],["url","Project URL (HTTPS)","url"],["description","Description","textarea"]],
    profiles: [["platform","Platform","text"],["url","Profile URL (HTTPS)","url"],["handle","Username / handle","text"]],
    experience: [["role","Role","text"],["organization","Organization","text"],["type","Type","text"],["period","Period","text"],["location","Location","text"],["description","Description","textarea"]],
    certifications: [["name","Certification","text"],["issuer","Issuer","text"],["url","Verification URL (HTTPS)","url"]]
  };
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) =>
      ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
  }
  async function api(path, options) {
    if (!API || API.includes("PLACEHOLDER")) throw new Error("Cloudflare API URL is not configured yet.");
    const opts = options || {};
    const headers = Object.assign({"Content-Type":"application/json"}, opts.headers || {});
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(API + path, Object.assign({}, opts, {headers,mode:"cors",cache:"no-store"}));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || ("Request failed (" + response.status + ")"));
    return data;
  }
  function setStatus(node, message, kind) {
    node.textContent = message || "";
    node.className = "status" + (kind ? " " + kind : "");
  }
  function showDashboard(){loginScreen.hidden=true;dashboard.hidden=false;}
  function showLogin(){dashboard.hidden=true;loginScreen.hidden=false;}
  function renderHome() {
    editorContent.innerHTML =
      '<p class="section-intro">Update the shared headline and the three paragraphs on the home page.</p>' +
      '<label>Headline / tagline<input data-edit="tagline" value="' + escapeHtml(content.tagline) + '"></label>' +
      '<label>Website tab icon image<input type="file" data-edit="faviconFile" accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,.ico"></label>' +
      '<p class="section-intro" data-favicon-status>' + (content.faviconUploaded ? 'A custom icon image is currently saved.' : 'The default site icon is currently in use.') + ' Select PNG, JPG, WEBP, GIF or ICO (maximum 512 KB), then save.</p>' +
      '<button type="button" class="remove" data-clear-favicon>Remove custom icon</button>' +
      '<div class="field-grid">' + (content.homeParagraphs || []).map((value,index) =>
        '<label class="wide">Introduction paragraph ' + (index+1) +
        '<textarea data-home-index="' + index + '">' + escapeHtml(value) + '</textarea></label>'
      ).join("") + '</div>';
  }
  function renderArray(section) {
    const items=content[section]||[];
    const labels={
      projects:["Projects","Add and update the project cards shown on the Projects page."],
      profiles:["Profiles","Manage the public profile links."],
      experience:["Experience","Manage roles, dates, locations and descriptions."],
      certifications:["Certifications","Manage certificate names, issuers and verification links."]
    };
    const list=items.map((item,index)=>{
      const inputHtml=fields[section].map(([key,label,type])=>{
        const value=escapeHtml(item[key]||"");
        const control=type==="textarea"
          ? '<textarea data-list="'+section+'" data-index="'+index+'" data-field="'+key+'">'+value+'</textarea>'
          : '<input type="'+type+'" data-list="'+section+'" data-index="'+index+'" data-field="'+key+'" value="'+value+'">';
        return '<label class="'+(type==="textarea"?"wide":"")+'">'+label+control+'</label>';
      }).join("");
      return '<article class="entry-card"><div class="entry-head"><span>ENTRY '+String(index+1).padStart(2,"0")+
        '</span><div class="entry-controls"><button type="button" class="move" data-move="-1" data-section="'+section+'" data-index="'+index+'" aria-label="Move entry up" title="Move up">↑</button><button type="button" class="move" data-move="1" data-section="'+section+'" data-index="'+index+'" aria-label="Move entry down" title="Move down">↓</button><button class="remove" data-remove="'+section+'" data-index="'+index+'">Remove</button></div></div>' +
        '<div class="field-grid">'+inputHtml+'</div></article>';
    }).join("");
    editorContent.innerHTML='<p class="section-intro">'+labels[section][1]+'</p>'+
      (section==="projects" ? '<label>Projects intro<input data-edit="projectsIntro" value="'+escapeHtml(content.projectsIntro||"")+'"></label>' : '')+
      (list||'<div class="empty">No entries yet. Add the first one below.</div>')+
      '<button class="add" data-add="'+section+'">+ Add entry</button>';
  }
  function renderSection(section) {
    activeSection=section;
    const order=["home","projects","profiles","experience","certifications"];
    const names={home:"Home",projects:"Projects",profiles:"Profiles",experience:"Experience",certifications:"Certifications"};
    sectionTitle.textContent=names[section]; sectionKicker.textContent="PAGE / 0"+(order.indexOf(section)+1);
    document.querySelectorAll("[data-section]").forEach((button)=>button.classList.toggle("active",button.dataset.section===section));
    if(section==="home") renderHome(); else renderArray(section);
    setStatus(saveStatus,"","");
  }
  async function loadContent() {
    const result=await api("/api/content",{method:"GET"});
    content=result.content; showDashboard(); renderSection("home");
  }
  loginForm.addEventListener("submit",async(event)=>{
    event.preventDefault(); setStatus(loginStatus,"Authenticating","");
    try{
      const result=await api("/api/login",{method:"POST",body:JSON.stringify({username:$("#username").value.trim(),password:$("#password").value})});
      token=result.token; sessionStorage.setItem("admin-session",token); $("#password").value="";
      await loadContent();
    }catch(error){setStatus(loginStatus,error.message,"error");}
  });
  document.querySelectorAll("[data-section]").forEach((button)=>button.addEventListener("click",()=>renderSection(button.dataset.section)));
  editorContent.addEventListener("input",(event)=>{
    const target=event.target;
    if(target.dataset.edit==="tagline") content.tagline=target.value;
    if(target.dataset.edit==="projectsIntro") content.projectsIntro=target.value;
    if(target.dataset.homeIndex!==undefined) content.homeParagraphs[Number(target.dataset.homeIndex)]=target.value;
    if(target.dataset.list && content[target.dataset.list] && content[target.dataset.list][Number(target.dataset.index)]) {
      content[target.dataset.list][Number(target.dataset.index)][target.dataset.field]=target.value;
    }
    setStatus(saveStatus,"Unsaved changes","");
  });
  editorContent.addEventListener("change", async (event) => {
    const target = event.target;
    if (target.dataset.edit !== "faviconFile") return;
    const file = target.files && target.files[0];
    if (!file) return;
    const extension = (file.name.split(".").pop() || "").toLowerCase();
    const mimeByExtension = {png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg", webp:"image/webp", gif:"image/gif", ico:"image/x-icon"};
    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/x-icon", "image/vnd.microsoft.icon"];
    const mime = allowedTypes.includes(file.type) ? file.type : mimeByExtension[extension];
    if (!mime) { setStatus(saveStatus, "Choose a PNG, JPG, WEBP, GIF or ICO image.", "error"); target.value = ""; return; }
    if (file.size > 512 * 1024) { setStatus(saveStatus, "The icon image must be 512 KB or smaller.", "error"); target.value = ""; return; }
    try {
      const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read the selected image."));
        reader.onerror = () => reject(new Error("Could not read the selected image."));
        reader.readAsDataURL(file);
      });
      const base64 = rawDataUrl.split(",")[1] || "";
      const dataUrl = "data:" + mime + ";base64," + base64;
      if (!base64 || dataUrl.length > 700000) throw new Error("The image is too large to save.");
      content.faviconData = dataUrl;
      content.faviconUploaded = true;
      content.faviconUrl = "";
      const status = editorContent.querySelector("[data-favicon-status]");
      if (status) status.textContent = "Selected " + file.name + ". Save changes to publish this icon.";
      setStatus(saveStatus, "Unsaved icon image", "");
    } catch (error) {
      setStatus(saveStatus, error.message, "error");
      target.value = "";
    }
  });
  editorContent.addEventListener("click",(event)=>{
    const button=event.target.closest("button"); if(!button) return;
    const addSection=button.dataset.add, removeSection=button.dataset.remove, moveDirection=button.dataset.move, moveSection=button.dataset.section;
    if (button.dataset.clearFavicon !== undefined) {
      content.faviconData = ""; content.faviconUploaded = false; content.faviconUrl = "";
      renderSection("home"); setStatus(saveStatus, "Unsaved changes — icon will be removed", ""); return;
    }
    if(addSection){
      const defaults={
        projects:{title:"",url:"",description:""},
        profiles:{platform:"",url:"",handle:""},
        experience:{role:"",organization:"",type:"",period:"",location:"",description:""},
        certifications:{name:"",issuer:"",url:""}
      };
      content[addSection].push(defaults[addSection]); renderSection(addSection); setStatus(saveStatus,"Unsaved changes","");
    }
    if(removeSection){
      content[removeSection].splice(Number(button.dataset.index),1);
      renderSection(removeSection); setStatus(saveStatus,"Unsaved changes","");
    }
    if(moveDirection && moveSection){
      const list=content[moveSection], from=Number(button.dataset.index), to=from+Number(moveDirection);
      if(Array.isArray(list) && to>=0 && to<list.length){
        [list[from],list[to]]=[list[to],list[from]];
        renderSection(moveSection); setStatus(saveStatus,"Unsaved changes — order updated","");
      }
    }
  });
  $("#save").addEventListener("click",async()=>{
    setStatus(saveStatus,"Saving to Cloudflare KV","");
    try{
      await api("/api/content",{method:"PUT",body:JSON.stringify(content)});
      if (Object.prototype.hasOwnProperty.call(content, "faviconData")) delete content.faviconData;
      setStatus(saveStatus,"Saved to Cloudflare KV.","success");
    }
    catch(error){setStatus(saveStatus,error.message,"error");}
  });
  $("#logout").addEventListener("click",()=>{
    token="";content=null;sessionStorage.removeItem("admin-session");showLogin();
  });
  if(token && API && !API.includes("PLACEHOLDER")){
    api("/api/session",{method:"GET"}).then(loadContent).catch(()=>{token="";sessionStorage.removeItem("admin-session");showLogin();});
  } else {
    showLogin();
    if(API.includes("PLACEHOLDER")) setStatus(loginStatus,"Backend URL will be added after Cloudflare setup.","");
  }
})();