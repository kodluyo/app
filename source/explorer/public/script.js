(function(){


  var documenter = documenter || {};

  documenter.modal = function(text=""){
    let parent = documenter.render(`
      <div style="position:fixed;left:0;top:0;width:100%;height:100%;background:#8888;z-index:20;backdrop-filter:blur(2px);z-index:10001;" documenter-modal>
        <div documenter-modal-content style="margin:2em auto;position:relative;background:var(--web-editable-background,#FFF);border-radius:1em;max-width:calc(100% - 4em);max-height:calc(100% - 4em);top:calc(50% - 2em);transform:translate(0,-50%);width:calc(100% - 5em);box-shadow:0px 0px 10px #888C;display:flex;">
          <div documenter-modal-content-text style="padding:1em;overflow-y:auto;flex:1;"></div>
        </div>
      </div>
    `)
    parent.firstElementChild.firstElementChild.innerHTML = text
    document.body.appendChild(parent)
    let close = documenter.render("<div hover light documenter-modal-close style='position:absolute;right:0;top:0;background:var(--web-editable-background,#FFF);border-radius:100px;padding:8px;transform:translate(50%, -50%);line-height:0;'></div>")
    close.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 -960 960 960" width="24" fill="currentColor"><path d="m256-200-56-56 224-224-224-224 56-56 224 224 224-224 56 56-224 224 224 224-56 56-224-224-224 224Z"/></svg>'
    parent.firstElementChild.appendChild(close)
    close.onclick = ()=>parent.remove();
    return parent
  }

  documenter.render = function(html){
    var mime = html.indexOf("xmlns=") == -1 ? "text/html" : "image/svg+xml";
    var parsed= documenter.render.parser.parseFromString(html, mime);
    return mime=="text/html" ? parsed.body.firstChild : parsed.firstChild;
  }
  documenter.render.parser = new DOMParser();

  documenter.on = function(events,selector,fn){
    if(events=="ready") events = "DOMContentLoaded"
    if(fn==null && selector instanceof Function){
      fn = selector
      selector = false
    }
    events.split(",").map(e=>e.trim()).map(event=>{
      document.addEventListener(event,function(e){
        if(selector==false){
          return fn.bind(document)(e)
        }
        let els = e.composedPath();
        for( el of els ){
          if( el instanceof Document ) continue;
          if( el instanceof Window ) continue;
          if( el.matches(selector) ){
            fn.bind(el)(e)
          }
        }
      })
    })
  }


  FileManager={}

  const Encode = function(content){
    const bytes = new TextEncoder().encode(content);
    const binary = Array.from(bytes, byte => String.fromCharCode(byte)).join("");
    return btoa(binary);
  }

  FileManager.LanguageEN ={
    selectFolder:"Select Folder",
    selectFile:"Select File",
    selectImage:"Select Image",
    image:"Image",
    file:"File",
    select:"Select",
    edit:"Edit",
    newFolder:"New Folder",
    newFile  :"New File",
    rename:"Rename",
    zip:"Zip",
    unzip:"Unzip",
    cut:"Cut",
    copy:"Copy",
    paste:"Paste",
    overwrite:"Overwrite",
    delete:"Delete",
    download:"Download",
    upload:"Upload",
    replace:"Replace",
    hidden:"Show/Hide Files",
    uploading:"Uploading...",
    zipName:"Zip name?",
    search:"Search...",
    cancel:"Cancel",
    loading:"Loading...",
    loaded:"Loaded",
    save:"Save",
    saving:"Saving...",
    saved:"Saved!",
    browse:"Browse",
    error:"Something went wrong",
    folderEmpty:"The folder is empty",
    fileName:"file name",
    properties: "Properties",
    convert : "Convert Image",
  }


  FileManager.LanguageTR ={
    selectFolder:"KlasÃ¶r SeÃ§",
    selectFile:"Dosya SeÃ§",
    selectImage:"Resim SeÃ§",
    image:"resim",
    file:"Dosya",
    select:"SeÃ§",
    edit:"DÃ¼zenle",
    newFolder:"Yeni KlasÃ¶r",
    newFile  :"Yeni Dosya",
    rename:"Yeniden AdlandÄ±r",
    zip:"SÄ±kÄ±ÅŸtÄ±r",
    unzip:"ArÅŸivi AÃ§",
    cut:"Kes",
    copy:"Kopyala",
    paste:"YapÄ±ÅŸtÄ±r",
    overwrite:"Ãœzerine Yaz",
    delete:"Sil",
    download:"Ä°ndir",
    upload:"YÃ¼kle",
    replace:"DeÄŸiÅŸtir",
    hidden:"DosyalarÄ± GÃ¶ster/Gizle",
    uploading:"YÃ¼kleniyor...",
    zipName:"ArÅŸiv AdÄ±?",
    search:"Ara...",
    cancel:"Ä°ptal",
    loading:"YÃ¼kleniyor...",
    loaded:"YÃ¼klendi",
    save:"Kaydet",
    saving:"Kaydediliyor...",
    saved:"Kaydedildi!",
    browse:"GÃ¶z at",
    error:"Bir hata oluÅŸtu",
    folderEmpty:"Bu klasÃ¶r boÅŸ",
    fileName:"dosya adÄ±",
    properties: "Ã–zellikler",
    convert : "Resmi DÃ¶nÃ¼ÅŸtÃ¼r",
  }
  FileManager.Language = FileManager.LanguageEN

  FileManager.Text = FileManager.Text || {};

  FileManager.Text.ConvertElementToTextNode=function(parent, tagNames=["BR"/* "B","I","U","STRIKE","SUB","SUP" */]){
    tagNames = tagNames.map(e=>e.toLowerCase());
    var children = parent.childNodes;
    for(var i=0; i<children.length; i++){
      var child = children[i];
      if(child.nodeType == 1){
        FileManager.Text.ConvertElementToTextNode(child, tagNames);
        if(tagNames.indexOf(child.tagName.toLowerCase()) == -1){
          var textNode = document.createTextNode(child.innerText);
          parent.insertBefore(textNode, child);
          parent.removeChild(child);
        }
      }
    }
  }
  
  
  FileManager.Text.RemoveOtherAttributes=function(parent, attributes=["style"]){
    attributes = attributes.map(e=>e.toLowerCase());
    var children = parent.childNodes;
    for(var i=0; i<children.length; i++){
      var child = children[i];
      if(child.nodeType == 1){
        FileManager.Text.RemoveOtherAttributes(child, attributes);
        for(var j=0; j<child.attributes.length; j++){
          var attribute = child.attributes[j];
          if(attributes.indexOf(attribute.name.toLowerCase()) == -1){
            child.removeAttribute(attribute.name);
          }
        }
      }
    }
  }
  
  FileManager.Text.TextInput=function(el){
    el.addEventListener("input",function(){
      FileManager.Text.ConvertElementToTextNode(el,[]);
      FileManager.Text.RemoveOtherAttributes(el,[]);
    })
  }

  let __SERVER__ = (function(){
    var src = document.currentScript.src;
    // remove ?.*
    var index = src.indexOf("?");
    if(index != -1) src = src.substring(0,index);
    return src;
  })()


  

  /** Find HTMLElement all parents */
  function Parents(element){
    let parents = [], parent =element
    while(parent!=null){
      parents.push(parent)
      parent=parent.parentElement
    }
    return parents
  }


  /** Build HTML string to HTMLElement. It must return one element */
  function Build(html){
    let parser = new DOMParser();
    let doc = parser.parseFromString(html, 'text/html');
    return doc.querySelector('body').firstElementChild;
  }

  /** Remove same element in array */
  function Distinct(arr) {
    function onlyUnique(value, index, self) {
        return self.indexOf(value) === index;
    }
    return arr.filter(onlyUnique);
  };

  /** Index of Element */
  function IndexOf(el){
    for (let index = 0; index < el.parentElement.children.length; index++) {
      const element = el.parentElement.children[index];
      if(element==el) return index;
    }
  }

  function SelectElement(element){
    // select all text in contenteditable
    // see http://stackoverflow.com/a/6150060/145346
    element.focus();
    var range, selection;
    if (document.body.createTextRange) {
      range = document.body.createTextRange();
      range.moveToElementText(element);
      range.select();
    } else if (window.getSelection) {
      selection = window.getSelection();
      range = document.createRange();
      range.selectNodeContents(element);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }

  /**
   * Format bytes as human-readable text.
   * @param bytes Number of bytes.
   * @param dp Number of decimal places to display.
   * 
   * @return Formatted string.
   */
  function FileSize(bytes, dp=0) {
    if (Math.abs(bytes) < 1000) {
      return bytes + ' B';
    }
    const units =  ['kB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'] 
    let u = -1;
    const r = 10**dp;
    do {
      bytes /= 1000;
      ++u;
    } while (Math.round(Math.abs(bytes) * r) / r >= 1000 && u < units.length - 1);
    return bytes.toFixed(dp) + ' ' + units[u];
  }

  



  /// @modal-view
  {
    

    /**
     * icon 
     * title
     * menu
     * content
     */
    FileManager.ModalView = function(options={}){

      if(options.closeButton==null) options.closeButton=true;
      if(options.theme==null) {
        options.theme=localStorage.getItem("web-editable--file-manager--theme") || "light";
      }
      

      let base = {}

      base.dom = Build(`
        <web-editable--modal-view theme="${options.theme}">
          <web-editable--modal-view-background></web-editable--modal-view-background>
          <web-editable--modal-view--head>
            <web-editable--modal-view--icon>${options.icon || "" }</web-editable--modal-view--icon>
            <web-editable--modal-view--title hide-on-mobile>${options.title}</web-editable--modal-view--title>
            <web-editable--modal-view--menu></web-editable--modal-view--menu>
            <web-editable--modal-view--close>${FileManager.Icons.times}</web-editable--modal-view--close>
          </web-editable--modal-view--head>
          <web-editable--modal-view--body></web-editable--modal-view--body>
          <web-editable--modal-view--footer></web-editable--modal-view--footer>
        </web-editable--modal-view>
      `)
      if(options.id){
        base.dom.setAttribute("id",options.id)
      }

      if(options.menu instanceof Node ){
        base.dom.querySelector("web-editable--modal-view--menu").append(options.menu)
      }
      if(options.body instanceof Node){
        base.dom.querySelector("web-editable--modal-view--body").append(options.body)
      }
      if(options.footer instanceof Node){
        base.dom.querySelector("web-editable--modal-view--footer").append(options.footer)
      }
      
      base.dom.modalView = base;

      base.on = function(event, callback){
        base.dom.addEventListener(event, callback)
      }

      base.close = function(){
        // Create event
        let event = new CustomEvent('close', {
          detail: base
        });
        // Dispatch event
        base.dom.dispatchEvent(event);
        base.dom.parentElement.removeChild(base.dom);
      }

      base.dom.querySelector('web-editable--modal-view--close').addEventListener('click', () => { base.close() })

      if(options.closeButton==false){
        base.dom.querySelector('web-editable--modal-view--close').style.display="none"
      }

      document.body.append(base.dom)

      return base;
    }
  }


  FileManager.upload = function(path,files){
    return FileManager.Select("upload",{uploadPath:path,uploadFiles:files})
  }



  FileManager.options = {
    server:__SERVER__,
    type:"explore",
    /* Select Options */
    accept:"*",
    multiple:false,
    /* Save Options */
    content: null,
    name:FileManager.Language.newFile,
    language: "en",
    /* UI OPTIONS */
    title:"",
    theme: localStorage.getItem("web-editable--file-manager--theme") || "light",
    id:null,
    hideThumbnailFolder:true,
    closeButton:true,
    path: localStorage.getItem("web-editable--file-manager--last-path") || "/",
  }
  

  /// @file-manager
  FileManager.Select=function(type,options={}){
    // Private Properties
    let canSelectFolder=false;
    let canSelectFile  =false;
    let canSelect      =false;
    let canEdit        =false;

    if( typeof(type) != "string" ) {
      options = type;
      type    = null;
    }

    function SetDefaults(object,addition){
      for (const key in addition) {
        if (Object.hasOwnProperty.call(addition, key)) {
          const element = addition[key];
          if(element!=null)
          object[key] = element;
        }
      }
      return object;
    }

    let _options = FileManager.options;


    // First Argument type
    if(type=="image" || type=="images"){
      _options.title          = FileManager.Language.selectImage
      _options.type           = "file"
      _options.accept         = ".jpg, .jpeg, .png, .gif, .bmp, .svg, .webp"
      if(type=="images") _options.multiple = true
    }else if(type=="folder" || type=="folders"){
      _options.title          = FileManager.Language.selectFolder
      _options.type           = "folder"
      _options.accept         = ""
      if(type=="folders") _options.multiple = true
    }else if(type=="file" || type=="files"){
      _options.title          = FileManager.Language.selectFile
      _options.type           = "file"
      _options.accept         = "*"
      if(type=="files") _options.multiple = true
    }else if(type==""){
      _options.title          = FileManager.Language.browse
      _options.type           = "explore"
      _options.accept         = "*"
    }else if(typeof(type)=="string"){
      _options.title          = FileManager.Language.selectFile
      _options.type           = "file"
      _options.accept         = type
    }


    // Default Options
    options=SetDefaults(_options,options)

    if(options.language=="tr") FileManager.Language = FileManager.LanguageTR
    if(options.language=="en") FileManager.Language = FileManager.LanguageEN
    



    // Options argument type
    if(options.type=="file"){
      canSelectFolder = false; 
      canSelectFile   = true; 
      canSelect       = true;
      canEdit         = false;
    }else if(options.type=="folder"){
      canSelectFolder = true;
      canSelectFile   = false;
      canSelect       = true;
      canEdit         = false;
    }else if(options.type=="any"){
      canSelectFolder = true;
      canSelectFile   = true;
      canSelect       = true;
      canEdit         = false;
    }else if(options.type=="save"){
      canSelectFolder = false;
      canSelectFile   = false;
      canSelect       = false;
      canEdit         = false;
    }else if(options.type=="explore"){
      canSelectFolder = false;
      canSelectFile   = false;
      canSelect       = false;
      canEdit         = true;
    }

    
    

    let thens = [];
    

    let modal;
    let path="/";
    let inode=null;
    
    let lastCommand=null;
    // [ [folder,file] , [folder,file] ]
    let lastCommandSources=[];

    // Usign for this element
    let base = {
      mode : "view",
      options: options,      
      backEndRoot:options.server,
      elements : {
        headButtons:{
          parent:null,
          viewModeButton:null,
          searchButton:null,
          newFolderButton:null,
          uploadButton:null,
          replaceButton:null,
          uploadHelper:null,
        },
        content:{
          parent:null,
          container:null,
          files:null,
          addressBar:null,
        },
        contextMenu:{
          parent:null,
          select:null,
          newFolder:null,
          newFile:null,
          rename:null,
          delete:null,
          copy:null,
          paste:null,
          cut:null,
          overwrite:null,
          zip:null,
          unzip:null,
          download:null, // TODO:: this download button
        },
        footer:{
          parent:null,
          fileName:null,
          saveButton:null,
          selectButton:null,
        }
      },
      actions:{
        select: null,
        newFolder: null,
        newFile : null,
        delete: null,
        rename: null,
        cut: null,
        copy: null,
        paste: null,
        overwrite: null,
        zip: null,
        unzip:null,
        upload: null,
      },
      commands:{
        save: (path,content)=>{},
        upload:(path,files,replace=false,showUI=false,refresh=false)=>{},
      },
      then: function(callback){
        thens.push(callback)
      }
    }

    let fileManager = base
    fileManager.selectedItems = [];

    
    // ########### base.path ########### //
    Object.defineProperty(base,"path",{
      get:()=>{ return path },
      set:(val)=>{
        base.dir(val)
      }
    })

    // ########### base.on("event",function(arg){}) ########### //
    let __triggers__ = [];
    base.on = function(event,fn){
      __triggers__.push({event,fn})
    }
    base.emit = function(event,args){
      for(let trigger of __triggers__){
        if(trigger.event==event || trigger.event=="*"){
          trigger.fn.call(base,args,event)
        }
      }
    }


    // @Post
    function Post(data){
      // Encode parameters and content
      if(data.parameters!=undefined) data.parameters = data.parameters.map(e=>Encode(e))
      if(data.content!=undefined) data.content = Encode(data.content)

      var formData = new FormData()
      for (const key in data) {
        if (Object.hasOwnProperty.call(data, key)) {
          const element = data[key];
          formData.append(key, element);
        }
      }
      
      return fetch( base.backEndRoot , {
        method: 'POST',
        body: formData
      }).then(e=>{
        if(e.ok){
          let json = e.json()
          if(json.status=="error"){
            base.elements.headButtons.uploadProgressbar.show(json.data,"error")
          }
          return json
        }
        /*
        if(e==null){
          base.elements.headButtons.uploadProgressbar.show("Server is not responding","error")
          return {
            status:"error",
            data:"Server is not responding"
          };
        }
        */
      }).catch(e=>{
        base.elements.headButtons.uploadProgressbar.show(FileManager.Language.error,"error",3000)
      })
    }



    
    base.commands = {

      send: function( command, parameters, datas={}, showUI=false ){
        if(showUI) base.elements.headButtons.uploadProgressbar.show( command , "loading" )
        if(datas==null) datas={}
        return Post({
          action:"command",
          command:command,
          parameters:[parameters],
          datas: datas,
        }).then(e=>{
          if(e.status=="error"){
            if(showUI) base.elements.headButtons.uploadProgressbar.show(e.data,"error" , 3000);
          }else{
            if(showUI) base.elements.headButtons.uploadProgressbar.show(e.data,"success",6000);
          }
          return e;
        })
      },
      save: function(path,content,showUI=false){
        if(showUI) base.elements.headButtons.uploadProgressbar.show( FileManager.Language.saving , "loading" )
        return Post({
          action:"command",
          command:"save",
          parameters:[path],
          content: content
        }).then(e=>{
          if(e.status=="error"){
            if(showUI) base.elements.headButtons.uploadProgressbar.show(e.data,"error" , 3000);
          }else{
            if(showUI) base.elements.headButtons.uploadProgressbar.show(FileManager.Language.saved,"success",2000);
          }
          return e;
        })
      },


      upload: function(targetPath,files,replace=false,showUI=false,refresh=false){
        let uploadText = FileManager.Language.uploading+ " "+files.length+" "+FileManager.Language.file;
        return new Promise((resolve,reject)=>{
          let data = new FormData();
          data.append("action","command")
          data.append("command","upload")
          data.append("parameters",Encode(targetPath))
          if(replace) data.append("replace","true")
          //data.append("inodes",inode)
          for(let i=0;i<files.length;i++){
            if(files[i].blob!=undefined){
              data.append("upload["+i+"]",files[i].blob, files[i].name);
            }else{
              data.append("upload["+i+"]",files[i]);
            }
          }
          
          let request = new XMLHttpRequest();
          request.open('POST', base.backEndRoot ); 
          
          request.upload.addEventListener('progress', function(e) {
            // Todo On System
            let percent_completed = parseInt( (e.loaded / e.total)*100 );
            if(showUI) base.elements.headButtons.uploadProgressbar.show( uploadText+ " " +percent_completed+" %" , percent_completed );
          });
          
          // request finished event
          request.addEventListener('load', function(e) {
            if(showUI) base.elements.headButtons.uploadProgressbar.show( "100%" , "success" , 2000 );
            resolve(JSON.parse(e.target.response).data)
            if(refresh && path==targetPath){
              Dir(path,JSON.parse(e.target.response).data)
            }
          });
          
          // send POST request to server
          request.send(data);
          if(showUI) base.elements.headButtons.uploadProgressbar.show( uploadText+"0%" , 0 );
        })
      },
      download:function(path){
        let fileName = path.split("/").pop()
        let a = document.createElement("a")
        a.href = base.backEndRoot + '?action=command&command=download&parameters='+Encode(path);
        a.download = fileName
        a.click()
        base.elements.headButtons.uploadProgressbar.show( FileManager.Language.loaded, "success",2000);
      }
    }


    if(type=="upload"){
      return base.commands.upload(options.uploadPath,options.uploadFiles,false);
    }
    
    if(type=="replace"){
      return base.commands.upload(options.uploadPath,options.uploadFiles,true);
    }


    base.actions = {


      select: function(){

      },

      color:function(e){
        let filePath = fileManager.selectedItems[0].getAttribute("path").split(/\/+/).join("/")
        if(e.target.matches("web-editable--file-manager--right-click-menu-item-text-color")){
          let color = e.target.style.background;
          if(color=="var(--web-editable-main)") color=null
          fileManager.selectedItems[0].style.color=color;
          fileManager.selectedItems[0].querySelector("web-editable--file-manager--item-icon").style.color = color
          localStorage.setItem("file-manager-color"+filePath,color);
          if(color==null) localStorage.removeItem("file-manager-color"+filePath)
        }
      },

      download:function(){
        let filePath = fileManager.selectedItems[0].getAttribute("path")
        return base.commands.download(filePath)
      },

      edit:function(){
        let fileName = fileManager.selectedItems[0].getAttribute("name")
        let filePath = fileManager.selectedItems[0].getAttribute("path")
        let fileExt  = fileManager.selectedItems[0].getAttribute("name").split(".").pop()
        let fill     = fileManager.selectedItems[0].querySelector("rect").getAttribute("fill")
        let languages = {
          "js"  : "javascript",
          "svg" : "html",
          "md"  : "markdown",
        }
        let fileLanguage = fileExt
        if(languages[fileExt]) fileLanguage=languages[fileExt];

        base.elements.headButtons.uploadProgressbar.show( FileManager.Language.loading, "loading");


      
        if([".zip",".png",".jpg",".jpeg",".mp3",".wav",".mp4",".avi",".mpg"].some(e=>filePath.toLowerCase().endsWith(e))){
          base.commands.download(filePath)
          return
        }


        Post({
          action:"command",
          command:"cat",
          parameters:[ filePath ],
          inodes:[fileManager.selectedItems[0].getAttribute("inode")]
        }).then(e=>{
          if(e.status=="error") return; // TODO: Error Message
          


          // From Remove Server
          //require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.31.1/min/vs' } })
          require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.47.0/min/vs' } })
          // From Local
          // require.config({ paths: { vs: WebEditable.webEditableRoot+"engine/vs" } })
          // From Local Server [NOT WORKING]
          //require.config({ paths: { vs: __WEB_EDITABLE_SERVER__+"?source=/vs" } })
          
          require(['vs/editor/editor.main'], function () {
            fileManager.selectedItems = []
            base.mode="edit"

            var codeElement = document.createElement("div");
            codeElement.classList.add("monaco-editor-container-component")
            codeElement.style.height="100%";

            if(!monaco.__customCommentsInstalled){

              monaco.languages.getLanguages().find(e=>e.id=="javascript").loader().then(e=>{
                e.language.tokenizer.root.splice(0,0,
                  [/\/\/\s*\!.*/, "custom-error"],
                  [/\/\/\s*\-.*/, "custom-negative"],
                  [/\/\/\s*\+.*/, "custom-success"],
                  [/\/\/\s*\=.*/, "custom-info"],
                  [/\/\/\s*\@.*/, "custom-success-info"],
                )
              })

              monaco.languages.getLanguages().find(e=>e.id=="php").loader().then(e=>{
                e.language.tokenizer.phpRoot.splice(6,0,
                  [/\/\/\s*\!.*/, "custom-error"],
                  [/\/\/\s*\-.*/, "custom-negative"],
                  [/\/\/\s*\+.*/, "custom-success"],
                  [/\/\/\s*\=.*/, "custom-info"],
                  [/\/\/\s*\@.*/, "custom-success-info"],
                )
              })
              
              monaco.editor.defineTheme("master-dark", {
                base: "vs-dark",
                inherit: true,
                rules: [
                  { token: "custom-info",  foreground: "03A9F4", fontStyle: "bold underline" },
                  { token: "custom-negative", foreground: "FFFF00", fontStyle: "bold underline" },
                  { token: "custom-success", foreground: "00FF00", fontStyle: "bold underline" },
                  { token: "custom-success-info", foreground: "CCFF00", fontStyle: "bold underline" },
                  { token: "custom-error",  foreground: "ff0000", fontStyle: "bold underline" },
                ],
                colors: {}
              });

              monaco.editor.defineTheme("master-light", {
                base: "vs",
                inherit: true,
                rules: [
                  { token: "custom-info", foreground: "1199FF", fontStyle: "bold underline" },
                  { token: "custom-negative", foreground: "AAAA00", fontStyle: "bold underline" },
                  { token: "custom-success", foreground: "00FF00", fontStyle: "bold underline" },
                  { token: "custom-success-info", foreground: "CCFF00", fontStyle: "bold underline" },
                  { token: "custom-error", foreground: "ff0000", fontStyle: "bold underline" },
                ],
                colors: {}
              });
              monaco.__customCommentsInstalled=true
            }



            let editor = monaco.editor.create(codeElement, {
              value: e.data.content,
              language: fileLanguage,
              theme: "master-"+options.theme.split("-")[0],
              automaticLayout: true,
              'semanticHighlighting.enabled': true,
            });
            //editor.getModel().updateOptions({ wordWrap: "off" })
            editor.updateOptions({
              tabSize: 2,
            })
            editor.getModel().updateOptions({ tabSize: 2 })
            fileManager.editor = editor;


            let buttons = Build(`
              <modal-view-div style="display:flex;flex:1;gap:10px;align-items:center;">
                <modal-view--head-info style="flex:1;">
                </modal-view--head-info>
                <web-editable--ui--button web-editable--ui--button--save>
                  ${FileManager.Icons.save}
                  <web-editable--ui--button-text>${FileManager.Language.save}</web-editable--ui--button-text>
                </web-editable--ui--button>
              </modal-view-div>
            `)

            
            buttons.saveButton = buttons.querySelector("[web-editable--ui--button--save]")
            buttons.headInfo = buttons.querySelector("modal-view--head-info")
            buttons.headInfo.append( buttons.progressBar = FileManager.ProgressBar("","var(--web-editable-primary)") )
            buttons.progressBar.hide()

            buttons.saveButton.onclick=function(){
              buttons.progressBar.show( FileManager.Language.saving , "loading" )
              base.commands.save(filePath,editor.getValue()).then(e=>{
                if(e.status=="error") return buttons.progressBar.show(e.data,"error" , 3000);
                buttons.progressBar.show(FileManager.Language.saved,"success",2000);
              })
            }


            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, function(e) {
              buttons.saveButton.click();
            });
            
            let editorModal =FileManager.ModalView({
              icon:FileManager.Icons.code,
              title:fileName,
              body:codeElement,
              menu:buttons,
              theme:options.theme
            })
            editorModal.on("close",()=>{
              base.mode="view"
              fileManager.elements.content.files.focus()
              base.emit("dir",base.path)
            })

            let backgroundImage = "url("+(localStorage.getItem("web-editable--file-manager--image") || "../background.png")+")"
            let backgroundImageOpacity = localStorage.getItem("web-editable--file-manager--image-opacity")

            editorModal.dom.querySelector("web-editable--modal-view-background").style.backgroundImage = backgroundImage
            editorModal.dom.querySelector("web-editable--modal-view-background").style.opacity = backgroundImageOpacity
            // Success progress bar
            base.elements.headButtons.uploadProgressbar.show( FileManager.Language.loaded, "success",2000);

            base.emit("file",{path:filePath,color:fill})
          });
        })

      },

      newFolder:function(){
        base.actions.__newItem__("folder")
      },

      newFile:function(){
        base.actions.__newItem__("file")
      },

      __newItem__ :function(type){
        base.mode = "newItem"

        let selectedItem = Build(`<web-editable--file-manager--item type="${type}" class="selected">
          <web-editable--file-manager--item-icon>${FileManager.Icons[type+"Icon"]}</web-editable--file-manager--item-icon>
          <web-editable--file-manager--item-name contenteditable=true spellcheck=false>${FileManager.Language["new"+type[0].toUpperCase()+type.substring(1)]}</web-editable--file-manager--item-name>
          <web-editable--file-manager--item-size></web-editable--file-manager--item-size>
          <web-editable--file-manager--item-date></web-editable--file-manager--item-date>
        </web-editable--file-manager--item>`)

        selectedItem.file_manager_create_item=function(){
          let newName = nameElement.innerText
          if(newName=="") return Dir(path)
          Post({
            action:"command",
            command:type=="folder" ? "mkdir" : "touch",
            parameters:[path+"/"+newName]
          }).then(e=>{
            Dir(path,[newName])
          })
        }

        let nameElement = selectedItem.querySelector("web-editable--file-manager--item-name")

        nameElement.onkeydown  = function(e){
          if(!nameElement.hasAttribute("contenteditable")) return;
          if(e.key=="Enter"){
            selectedItem.file_manager_create_item();
            e.preventDefault();
          }
          if(e.key=="Escape"){
            nameElement.innerText=""          
            Dir(path);
            e.preventDefault();
          }
        }

        nameElement.addEventListener("focusout",function(e){
          selectedItem.file_manager_create_item();
        })

        base.elements.content.files.appendChild(selectedItem)

        selectedItem.scrollIntoViewIfNeeded()

        SelectElement(nameElement)
        

        fileManager.selectedItems=[]
        UpdateSelectedFileItems()
        
      },

      delete:function(){
        Post({
          action:"command",
          command:"rm",
          parameters: fileManager.selectedItems.map(e=>e.getAttribute("path")),
          inodes: fileManager.selectedItems.map(e=>e.getAttribute("inode"))
        }).then(e=>{
          if(e.status=="success"){
            Dir(path)
          }
        })
      },

      hidden:function(){
        localStorage.setItem("web-editable--file-manager--show-hidden-files", 
          localStorage.getItem("web-editable--file-manager--show-hidden-files")==1 ? 0 : 1
        );
        Dir(path)
      },

      rename: function(){
        let selectedItem = fileManager.selectedItems[0]
        let nameElement = selectedItem.querySelector("web-editable--file-manager--item-name")
        base.mode = "rename"
        renameElement = selectedItem;
        selectedItem.file_manager_rename=function(){
          let newName = nameElement.innerText
          let folderPath = selectedItem.getAttribute("folder")
          if(newName=="") return Dir(path)
          Post({
            action:"command",
            command:"mv",
            parameters:[folderPath+"/"+selectedItem.getAttribute("name"),folderPath+"/"+newName],
            inodes:[selectedItem.getAttribute("inode")]
          }).then(e=>{
            Dir(path,[newName])
          })
        }

        nameElement.setAttribute("contenteditable","true")
        nameElement.setAttribute("spellcheck","false")
        SelectElement(nameElement)

        nameElement.onkeydown  = function(e){
          if(!nameElement.hasAttribute("contenteditable")) return;
          if(e.key=="Enter"){
            selectedItem.file_manager_rename();
            e.preventDefault();
          }
          if(e.key=="Escape"){
            nameElement.innerText=""          
            Dir(path);
            e.preventDefault();
          }
        }

        nameElement.addEventListener("focusout",function(e){
          selectedItem.file_manager_rename();
        })

        fileManager.selectedItems=[]
        UpdateSelectedFileItems()

      },

      convert:function(){
        let format = prompt( "Format:", "webp" );
        Post({
          action:"command",
          command:"convert",
          parameters: [ fileManager.selectedItems[0].getAttribute("path"), format ],
          inodes:[...fileManager.selectedItems.map(e=>e.getAttribute("inode"))]
        }).then(e=>{
          Dir(path)
        })
      },

      zip:function(){
        let fileName = prompt( FileManager.Language.zipName ,fileManager.selectedItems[0].getAttribute("name")+".zip");
        Post({
          action:"command",
          command:"zip",
          parameters: [...fileManager.selectedItems.map(e=>e.getAttribute("path")), path + "/" + fileName],
          inodes:[...fileManager.selectedItems.map(e=>e.getAttribute("inode"))]
        }).then(e=>{
          Dir(path,[e.data])
        })
      },

      unzip:function(){
        let extractPath = fileManager.selectedItems[0].getAttribute("name").split(".")
        extractPath.pop()
        extractPath = extractPath.join(".")
        Post({
          action:"command",
          command:"unzip",
          parameters: [fileManager.selectedItems[0].getAttribute("path"), path+"/"+extractPath],
          inodes:[fileManager.selectedItems[0].getAttribute("inode")]
        }).then(e=>{
          Dir(path)
        })
      },

      cut:function(){
        lastCommand="cut"
        lastCommandSources = fileManager.selectedItems.map(e=>[e.getAttribute("folder"),e.getAttribute("name") ] )
        lastCommandInodes = fileManager.selectedItems.map(e=>e.getAttribute("inode"))
        fileManager.selectedItems.forEach(e=>e.classList.add("cutted"))
        fileManager.selectedItems = []
        UpdateSelectedFileItems()
      },

      copy:function(){
        lastCommand="copy"
        lastCommandSources = fileManager.selectedItems.map(e=>[e.getAttribute("folder"),e.getAttribute("name") ] )
        lastCommandInodes = fileManager.selectedItems.map(e=>e.getAttribute("inode"))
        fileManager.selectedItems = []
        UpdateSelectedFileItems()
      },

      _PASTE_:function(overWrite=false){
        
        let command = lastCommand=="cut" ? "mv" : "cp";
        // For Server overWrite command
        
        let commandArgument = overWrite ? "-f" : "";
        // If selected item, path is selected item, else path is current path
        
        let target =  fileManager.selectedItems.length==1 ? fileManager.selectedItems[0].getAttribute("path") : path;
        
        // For each all selected item, do command
        lastCommandSources.forEach((e,i)=>{
          Post({
            action:"command",
            command: command + commandArgument,
            parameters:[e[0]+"/"+e[1],target+"/"+e[1]],
            inodes:[ lastCommandInodes[i] ]
          }).then(e=>{
            Dir(path)
          })
        })

        // If command is cut dont forget last command and sources
        if(lastCommand=="cut"){  
          lastCommand=null
          lastCommandSources = []
        }
      },

      paste:function(){
        this._PASTE_(false)
      },

      overwrite: function(){
        this._PASTE_(true)
      },
      
      //! None Using now
      _uploadFiles:function(files){
        let uploadText = FileManager.Language.uploading+ " "+files.length+" "+FileManager.Language.file;
        let uploadDir = path;

        let data = new FormData();
        data.append("action","command")
        data.append("command","upload")
        if(replace) data.append("replace","true")
        data.append("parameters",Encode(path))
        data.append("inodes",inode)
        for(let i=0;i<files.length;i++){
          data.append("upload["+i+"]",files[i])
        }
        

        let request = new XMLHttpRequest();
        request.open('POST', base.backEndRoot ); 
        
        
        // upload progress event
        request.upload.addEventListener('progress', function(e) {
          // upload progress as percentage
          let percent_completed = parseInt( (e.loaded / e.total)*100 );
          base.elements.headButtons.uploadProgressbar.show( uploadText+ " " +percent_completed+" %" , percent_completed );
          
        });
        
        // request finished event
        request.addEventListener('load', function(e) {
          if(uploadDir==path){
            Dir(path,JSON.parse(e.target.response).data)
          }
          base.elements.headButtons.uploadProgressbar.show( "100%" , "success" , 2000 );
        });
        
        // send POST request to server
        request.send(data);
        base.elements.headButtons.uploadProgressbar.show( uploadText+"0%" , 0 );
      },

      upload: function(replace=false){
        let input =  document.createElement("input")
        input.type="file"
        input.multiple="multiple"

        input.oninput = (e)=>{
          base.commands.upload(path,input.files,replace,true,true)
        }
        input.click();
      },

      properties: function(){
        let folder =  fileManager.selectedItems.length ? fileManager.selectedItems[0].getAttribute("path") : base.path
        base.commands.send("properties",folder,null,true);
      }
      

    }

    



    base.elements.headButtons.parent = Build(`
      <modal-view-div style="display:flex;flex:1;gap:8px;align-items:center;">
        <modal-view--head-info style="flex:1;">
          
        </modal-view--head-info>

        <web-editable--ui--input web-editable--ui--input--search style="display:none;flex:1;min-width:120px;" contenteditable=true spellcheck=false placeholder="${FileManager.Language.search}"></web-editable--ui--input>
        <web-editable--ui--icon-button web-editable--ui--icon-button-search>
          ${FileManager.Icons.search}
        </web-editable--ui--icon-button>
        <web-editable--ui--icon-button web-editable--ui--icon-button-view-mode>
          ${FileManager.Icons.grid}
        </web-editable--ui--icon-button>
        <web-editable--ui--icon-button web-editable--ui--icon-button-change-theme>
          ${FileManager.Icons.contrast}
        </web-editable--ui--icon-button>
        <web-editable--ui--button popup-button web-editable--ui--button-new-folder style="background: #ff9800;">
          ${FileManager.Icons.newFolder}
          <web-editable--ui--button-text>${FileManager.Language.newFolder}</web-editable--ui--button-text>
        </web-editable--ui--button>
        <web-editable--ui--button web-editable--ui--button-upload>
          ${FileManager.Icons.upload}
          <web-editable--ui--button-text>${FileManager.Language.upload}</web-editable--ui--button-text>
        </web-editable--ui--button>
        <web-editable--ui--button web-editable--ui--button-replace>
          ${FileManager.Icons.upload}
          <web-editable--ui--button-text>${FileManager.Language.replace}</web-editable--ui--button-text>
        </web-editable--ui--button>
      </modal-view-div>
    `)


    base.elements.headButtons.viewModeButton = base.elements.headButtons.parent.querySelector("[web-editable--ui--icon-button-view-mode]")
    base.elements.headButtons.changeThemeButton = base.elements.headButtons.parent.querySelector("[web-editable--ui--icon-button-change-theme]")
    base.elements.headButtons.searchInput = base.elements.headButtons.parent.querySelector("[web-editable--ui--input--search]")
    base.elements.headButtons.searchButton = base.elements.headButtons.parent.querySelector("[web-editable--ui--icon-button-search]")
    base.elements.headButtons.newFolderButton = base.elements.headButtons.parent.querySelector("[web-editable--ui--button-new-folder]")
    base.elements.headButtons.uploadButton = base.elements.headButtons.parent.querySelector("[web-editable--ui--button-upload]")
    base.elements.headButtons.replaceButton = base.elements.headButtons.parent.querySelector("[web-editable--ui--button-replace]")
    base.elements.headButtons.uploadHelper = base.elements.headButtons.parent.querySelector("modal-view--head-info")
    base.elements.headButtons.uploadProgressbar = FileManager.ProgressBar("","var(--web-editable-primary)")
    base.elements.headButtons.uploadProgressbar.hide()
    base.elements.headButtons.uploadHelper.append( base.elements.headButtons.uploadProgressbar )

    // Search Button
    FileManager.Text.TextInput(base.elements.headButtons.searchInput)
    base.elements.headButtons.searchInput.oninput=function(e){ UpdateVisibleFileItems() }
    base.elements.headButtons.searchInput.onkeydown=function(e){
      if(e.key=="Escape"){
        base.elements.headButtons.searchInput.innerText = ""
        base.elements.headButtons.searchInput.style.display="none"
        UpdateVisibleFileItems()
      }
    }

    base.elements.headButtons.searchButton.onclick=function(){
      if(base.elements.headButtons.searchInput.style.display=="none"){
        base.elements.headButtons.searchInput.style.display="flex"
        base.elements.headButtons.searchInput.focus()
      }else{
        base.elements.headButtons.searchInput.style.display="none"
        base.elements.headButtons.searchInput.innerText="";
        UpdateVisibleFileItems()
      }
    }

    

    // New Folder button
    base.elements.headButtons.newFolderButton.onclick=function(){
      base.actions.newFolder();
    }

    // Upload Button
    base.elements.headButtons.uploadButton.onclick=function(){
      base.actions.upload();
    }

    // Replace Button
    base.elements.headButtons.replaceButton.onclick=function(){
      base.actions.upload(true);
    }

    // View Mode Button
    base.elements.headButtons.viewModeButton.onclick=function(){
      let viewModes = ["grid-image","grid","detail","list"];
      let currentMode = viewModes.indexOf(base.elements.content.container.getAttribute("view-mode"))
      let nextMode = (currentMode+1)%viewModes.length;
      base.elements.content.container.setAttribute("view-mode",viewModes[nextMode])
      base.elements.headButtons.viewModeButton.innerHTML = FileManager.Icons[viewModes[nextMode]]
      localStorage.setItem("web-editable--file-manager--view-mode",viewModes[nextMode])
    }

    // change theme
    base.elements.headButtons.changeThemeButton.onclick=function(){
      var modal = documenter.modal(`
      <div style="font-family: system-ui;font-size: 1.25em;display: flex;align-items: center;justify-content: space-between;">
        Theme: 
        <select style="width:320px;border:none;outline:none;box-shadow:inset 0 0 0 2px #000;font-size: 1em;font-family: system-ui;padding: .5em;">
          <option>light</option>
          <option>dark</option>
          <option>dark-yellow</option>
        </select>
      </div>
      <br>
      <div style="font-family: system-ui;font-size: 1.25em;display: flex;align-items: center;justify-content: space-between;">
        Image: 
        <input name="image" value='../background.png' style="width:320px;border:none;outline:none;box-shadow:inset 0 0 0 2px #000;font-size: 1em;font-family: system-ui;padding: .5em;">
      </div>
      <pre>https://source.unsplash.com/random/1200x800/?space
../background.png</pre>
      <br>
      <div style="font-family: system-ui;font-size: 1.25em;display: flex;align-items: center;justify-content: space-between;">
        Opacity: 
        <input type="range" min="0" max="1" step="0.02" name="opacity" value='0.25' style="width:320px;border:none;outline:none;font-size: 1em;font-family: system-ui;padding: .5em;">
      </div>
      <br>
      `);
      modal.querySelector("select").value = localStorage.getItem("web-editable--file-manager--theme") || "light"
      modal.querySelector("input[name=image]").value = localStorage.getItem("web-editable--file-manager--image") || "../background.png"
      modal.querySelector("input[name=opacity]").value = localStorage.getItem("web-editable--file-manager--image-opacity") || "0.25"

      modal.querySelector("select").oninput = function(){
        base.modal.dom.setAttribute("theme", this.value)
        localStorage.setItem("web-editable--file-manager--theme", this.value)
      }
      modal.querySelector("input[name=image]").oninput = function(){
        document.querySelector("web-editable--modal-view-background").style.backgroundImage = "url("+this.value+")"
        localStorage.setItem("web-editable--file-manager--image", this.value)
      }
      modal.querySelector("input[name=opacity]").oninput = function(){
        document.querySelector("web-editable--modal-view-background").style.opacity = this.value
        localStorage.setItem("web-editable--file-manager--image-opacity", this.value)
      }

      
      // let modes = ["light","light-winter","dark-custom","dark-night","dark-space","dark"];
      // let currentMode = modes.indexOf(base.modal.dom.getAttribute("theme"))
      // let nextMode = (currentMode+1)%modes.length;
      // base.modal.dom.setAttribute("theme",modes[nextMode])
      // localStorage.setItem("web-editable--file-manager--theme",modes[nextMode])
    }
    


  
    // @content
    base.elements.content.parent = Build(`
      <web-editable--file-manager>
        <web-editable--file-manager--address-bar></web-editable--file-manager--address-bar>
        <web-editable--file-manager--files-container show-details="false" view-mode="grid-image">
          <web-editable--file-manager--files tabindex=-1 style="outline:none"></web-editable--file-manager--files>
          <modal-view--details-module></modal-view--details-module>
        </web-editable--file-manager--files-container>
      </web-editable--file-manager>
    `);
    base.elements.content.files = base.elements.content.parent.querySelector("web-editable--file-manager--files");
    base.elements.content.container = base.elements.content.parent.querySelector("web-editable--file-manager--files-container");
    base.elements.content.addressBar = base.elements.content.parent.querySelector("web-editable--file-manager--address-bar");

    // Set View Mode From Last localStorage
    base.elements.content.container.setAttribute("view-mode",localStorage.getItem("web-editable--file-manager--view-mode") || "grid-image" )
    base.elements.headButtons.viewModeButton.innerHTML = FileManager.Icons[localStorage.getItem("web-editable--file-manager--view-mode") || "grid-image" ]
    

    if(options.type!="explore"){
      base.elements.footer.parent = Build(`
        <modal-view-div style="display:flex;flex:1;gap:10px;align-items:center;margin-left:10px;margin-right:10px;">
          <web-editable--ui--input web-editable--ui--input--file-name style="display:none;flex:1;min-width:120px;" contenteditable=true spellcheck=false placeholder="${FileManager.Language.fileName}"></web-editable--ui--input>
          <modal-view-div style="flex:1"></modal-view-div>
          <web-editable--ui--button>${FileManager.Language.select}</web-editable--ui--button>
        </modal-view-div>
      `)
      if(options.type=="file" || options.type=="folder" || options.type=="any"){
        base.elements.footer.selectButton = base.elements.footer.parent.querySelector("web-editable--ui--button")
        base.elements.footer.selectButton.onclick=function(){ Select() }
      }
      if(options.type=="save"){
        base.elements.footer.fileName = base.elements.footer.parent.querySelector("[web-editable--ui--input--file-name]")
        base.elements.footer.fileName.style.display = null
        if(options.name) base.elements.footer.fileName.innerText=options.name;

        base.elements.footer.saveButton = base.elements.footer.parent.querySelector("web-editable--ui--button")
        base.elements.footer.saveButton.innerText = FileManager.Language.save;
        base.elements.footer.saveButton.onclick=function(){ 
          if(options.content!=null){
            base.commands.save(path+"/"+base.elements.footer.fileName.innerText, options.content , true).then(e=>{
              Exit( [("/" + path + "/" + base.elements.footer.fileName.innerText).split(/\/+/).join("/")] )
            });
          }else{
            Exit( [("/" + path + "/" + base.elements.footer.fileName.innerText).split(/\/+/).join("/")] )
          }
        }
      }
      
    }




    Element.prototype.parents = function(selector) {
      var elements = [];
      var elem = this;
      var ishaveselector = selector !== undefined;

      while ((elem = elem.parentElement) !== null) {
        if (elem.nodeType !== Node.ELEMENT_NODE) {
          continue;
        }

        if (!ishaveselector || elem.matches(selector)) {
          elements.push(elem);
        }
      }

      return elements;
    };
    
    //--  Upload Drag & Drop --//
    base.elements.content.container.dragIndex = 0
    base.elements.content.container.addEventListener("dragover",function(e){
      e.preventDefault();
      e.stopPropagation();
      base.elements.content.container.dragIndex++
      base.elements.content.container.classList.add("web-editable--dragover")
    })

    base.elements.content.container.addEventListener("dragleave",function(e){
      if(e.fromElement==null){
        e.preventDefault();
        e.stopPropagation();
        base.elements.content.container.classList.remove("web-editable--dragover")  
      }else{
        let els = [e.fromElement , e.fromElement.parents()]
        if(els.indexOf(base.elements.content.container)==-1){
          e.preventDefault();
          e.stopPropagation();
          base.elements.content.container.classList.remove("web-editable--dragover")  
        }
      }
    })

    base.elements.content.container.addEventListener("drop",function(e){
      e.preventDefault();
      e.stopPropagation();
      base.elements.content.container.classList.remove("web-editable--dragover")
      let files = e.dataTransfer.files;
      base.commands.upload(path,files,false,true,true)
    })




    base.elements.contextMenu.parent = Build(`
      <web-editable--file-manager--right-click-menu style="display:none;">

        <web-editable--file-manager--right-click-menu-item style="border-bottom:1px solid var(--web-editable-second)" file-manager--command="select">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.grid}
            ${FileManager.Language.select}
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item style="border-bottom:1px solid var(--web-editable-second)" file-manager--command="download">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.download}
            ${FileManager.Language.download}
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item file-manager--command="edit">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.edit}
            ${FileManager.Language.edit}
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>

        
        <web-editable--file-manager--right-click-menu-item file-manager--command="convert">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.properties}
            ${FileManager.Language.convert}
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item file-manager--command="newFolder">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.newFolder}
            ${FileManager.Language.newFolder}
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item file-manager--command="newFile">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.newFile}
            ${FileManager.Language.newFile}
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item style="border-bottom:1px solid var(--web-editable-second)" file-manager--command="rename">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.rename}
            ${FileManager.Language.rename}
          </web-editable--file-manager--right-click-menu-item-text>
          <web-editable--file-manager--right-click-menu-item-shortcut>F2</web-editable--file-manager--right-click-menu-item-shortcut>
        </web-editable--file-manager--right-click-menu-item>
      
        <web-editable--file-manager--right-click-menu-item file-manager--command="zip">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.zip}
            ${FileManager.Language.zip}
          </web-editable--file-manager--right-click-menu-item-text>
          <web-editable--file-manager--right-click-menu-item-shortcut></web-editable--file-manager--right-click-menu-item-shortcut>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item style="border-bottom:1px solid var(--web-editable-second)" file-manager--command="unzip">
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.unzip}
            ${FileManager.Language.unzip}
          </web-editable--file-manager--right-click-menu-item-text>
          <web-editable--file-manager--right-click-menu-item-shortcut></web-editable--file-manager--right-click-menu-item-shortcut>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item file-manager--command="cut"> 
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.cut}
            ${FileManager.Language.cut}
          </web-editable--file-manager--right-click-menu-item-text>
          <web-editable--file-manager--right-click-menu-item-shortcut>Ctrl+X</web-editable--file-manager--right-click-menu-item-shortcut>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item file-manager--command="copy"> 
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.copy}
            ${FileManager.Language.copy}
          </web-editable--file-manager--right-click-menu-item-text>
          <web-editable--file-manager--right-click-menu-item-shortcut>Ctrl+C</web-editable--file-manager--right-click-menu-item-shortcut>
        </web-editable--file-manager--right-click-menu-item>
        <web-editable--file-manager--right-click-menu-item file-manager--command="paste"> 
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.paste}
            ${FileManager.Language.paste}
          </web-editable--file-manager--right-click-menu-item-text>
          <web-editable--file-manager--right-click-menu-item-shortcut>Ctrl+V</web-editable--file-manager--right-click-menu-item-shortcut>
        </web-editable--file-manager--right-click-menu-item>
        <web-editable--file-manager--right-click-menu-item file-manager--command="overwrite"> 
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.paste}
            ${FileManager.Language.overwrite}
          </web-editable--file-manager--right-click-menu-item-text>
          <web-editable--file-manager--right-click-menu-item-shortcut>Ctrl+Shift+V</web-editable--file-manager--right-click-menu-item-shortcut>
        </web-editable--file-manager--right-click-menu-item>
        <web-editable--file-manager--right-click-menu-item file-manager--command="delete"> 
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.trash}
            ${FileManager.Language.delete}
          </web-editable--file-manager--right-click-menu-item-text>
          <web-editable--file-manager--right-click-menu-item-shortcut>Delete</web-editable--file-manager--right-click-menu-item-shortcut>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item file-manager--command="properties"> 
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.properties}
            ${FileManager.Language.properties}
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>

         <web-editable--file-manager--right-click-menu-item file-manager--command="color" style="background:inherit;"> 
          <web-editable--file-manager--right-click-menu-item-text style="gap:4px;">

            <web-editable--file-manager--right-click-menu-item-text-color style="background:#00FF00;width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>

            <web-editable--file-manager--right-click-menu-item-text-color style="background:#00ffdb;width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>

            <web-editable--file-manager--right-click-menu-item-text-color style="background:#377cf5;width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>

            <web-editable--file-manager--right-click-menu-item-text-color style="background:#673ab7;width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>

            <web-editable--file-manager--right-click-menu-item-text-color style="background:#ff4eeb;width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>

            <web-editable--file-manager--right-click-menu-item-text-color style="background:#f44336;width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>

            <web-editable--file-manager--right-click-menu-item-text-color style="background:#ffeb3b;width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>

            <web-editable--file-manager--right-click-menu-item-text-color style="background:#9e9e9e;width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>

            <web-editable--file-manager--right-click-menu-item-text-color style="background:var(--web-editable-main);width:16px;height:16px;border-radius:100%;cursor:pointer;">
            </web-editable--file-manager--right-click-menu-item-text-color>
            
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>

        <web-editable--file-manager--right-click-menu-item file-manager--command="hidden" style="border-top:1px solid var(--web-editable-second)"> 
          <web-editable--file-manager--right-click-menu-item-text>
            ${FileManager.Icons.hidden}
            ${FileManager.Language.hidden}
          </web-editable--file-manager--right-click-menu-item-text>
        </web-editable--file-manager--right-click-menu-item>
      </web-editable--file-manager--right-click-menu>
    `)


    // Detect command items
    for(let command of ["select","download","edit","newFolder","newFile","rename","zip","unzip","cut","copy","paste","overwrite","delete","color","properties","convert"]){
      base.elements.contextMenu[command] = base.elements.contextMenu.parent.querySelector("[file-manager--command='"+command+"']")
    }

    base.elements.contextMenu.parent.addEventListener("click",function(e){
      let button = Parents(e.target).find(e=>e.tagName.toLowerCase()=="web-editable--file-manager--right-click-menu-item")
      if(button){
        // If button disabled dont click
        if( button .classList.contains("disabled") ) return;
        // Get button command
        let command = button.getAttribute("file-manager--command");
        // Call Command
        base.actions[command](e);
        // Hide Context Menu
        base.elements.contextMenu.parent.style.display="none"
      }
    })



    function Shortcuts(e){
      if(fileManager.elements.content.parent.contains(e.target)==false) return
      if(modal.dom.style.display=="none") return;
      if( Parents( e.target ).find(e=>e.hasAttribute("contenteditable"))  ){
        // Ctrl F
        if(e.ctrlKey && e.key=="f"){
          e.preventDefault();
        }
        return;
      }

      if(base.mode=="view"){
        
        // RENAME
        if(e.key=="F2"){
          if( fileManager.selectedItems.length==1 ){
            base.actions.rename()
          }
        }
  
        // DELETE
        if(e.key=="Delete"){
          if( fileManager.selectedItems.length>0 ){
            base.actions.delete()
          }
        }
  
        // Copy
        if(e.key=="c" && e.ctrlKey){
          if( fileManager.selectedItems.length>0 ){
            base.actions.copy()
          }
        }
  
        // Cut
        if(e.key=="x" && e.ctrlKey){
          if( fileManager.selectedItems.length>0 ){
            base.actions.cut()
          }
        }
  
        // Paste
        if(e.key=="v" && e.ctrlKey){
          if( fileManager.selectedItems.length<2 ){
            base.actions.paste()
          }
        }
  
        // Overwrite
        if(e.key=="v" && e.ctrlKey && e.shiftKey){
          if( fileManager.selectedItems.length<2 ){
            base.actions.overwrite()
          }
        }
  
        // Select All
        if(e.key=="a" && e.ctrlKey){
          fileManager.selectedItems = Array.from( base.elements.content.files.querySelectorAll("web-editable--file-manager--item") )
          UpdateSelectedFileItems()
          e.preventDefault();
        }
  
        // Enter
        if(e.key=="Enter"){
          if( fileManager.selectedItems.length==1 && fileManager.selectedItems[0].getAttribute("type")=="folder" ){
            Dir(path+"/"+fileManager.selectedItems[0].getAttribute("name"))
          }else if( fileManager.selectedItems.length==1 && fileManager.selectedItems[0].getAttribute("type")=="file" ){
            Select();
          }
        }

        // Backspace
        if(e.key=="Backspace"){
          if( path.split("/").length>1 ){
            Dir(path.split("/").slice(0,-1).join("/"),[path.split("/").pop()])
          }
        }


        // Left
        if(e.key=="ArrowLeft"){
          let index;
          if(fileManager.selectedItems.length<2){
            if( fileManager.selectedItems.length==0 ){
              index = 0;
            }else if( fileManager.selectedItems.length==1 ){
              index = IndexOf( fileManager.selectedItems[0] )
              index--;
              if(index<0) index=0;
            }
            fileManager.selectedItems = [ base.elements.content.files.children[index] ]
            UpdateSelectedFileItems()
            fileManager.selectedItems[0].scrollIntoViewIfNeeded()
          }
        }

        // Right
        if(e.key=="ArrowRight"){
          let index;
          if(fileManager.selectedItems.length<2){
            if( fileManager.selectedItems.length==0 ){
              index = 0;
            }else if( fileManager.selectedItems.length==1 ){
              index = IndexOf( fileManager.selectedItems[0] )
              index++;
              if(index>=base.elements.content.files.children.length) index=base.elements.content.files.children.length-1;
            }
            fileManager.selectedItems = [ base.elements.content.files.children[index] ]
            UpdateSelectedFileItems()
            fileManager.selectedItems[0].scrollIntoViewIfNeeded()
          }
        }


        function GetColumnCount(){
          return Math.floor(base.elements.content.files.offsetWidth/(base.elements.content.files.children[0].offsetWidth+2*base.elements.content.files.children[0].offsetLeft))
        }

        // Down
        if(e.key=="ArrowDown"){
          let index;
          if(fileManager.selectedItems.length<2){
            if( fileManager.selectedItems.length==0 ){
              index = 0;
            }else if( fileManager.selectedItems.length==1 ){
              index = IndexOf( fileManager.selectedItems[0] )
              index+=GetColumnCount();
              if(index>=base.elements.content.files.children.length) index=base.elements.content.files.children.length-1;
            }
            fileManager.selectedItems = [ base.elements.content.files.children[index] ]
            UpdateSelectedFileItems()
            fileManager.selectedItems[0].scrollIntoViewIfNeeded()
          }
        }


        // Up
        if(e.key=="ArrowUp"){
          let index;
          if(fileManager.selectedItems.length<2){
            if( fileManager.selectedItems.length==0 ){
              index = 0;
            }else if( fileManager.selectedItems.length==1 ){
              index = IndexOf( fileManager.selectedItems[0] )
              index-=GetColumnCount();
              if(index<0)index=0;
            }
            fileManager.selectedItems = [ base.elements.content.files.children[index] ]
            UpdateSelectedFileItems()
            fileManager.selectedItems[0].scrollIntoViewIfNeeded()
          }
        }

        // Find
        if(e.key=="f" && e.ctrlKey){
          base.elements.headButtons.searchButton.click();
          // base.elements.headButtons.searchInput.focus();
          e.preventDefault();
        }
      }
    }

    window.addEventListener("keydown",Shortcuts)
    //base.elements.content.parent.addEventListener("keydown",Shortcuts)

    function SelectableCheck(){
      let length = fileManager.selectedItems.length;
      let _selectedItems = Array.from(fileManager.selectedItems)

      if(canSelect==false) return false;

      // Check Select State
      if( canSelectFolder==false ){
        _selectedItems = _selectedItems.filter(e=> e.getAttribute("type")!="folder" )
      }

      if( canSelectFile==false ){
        _selectedItems = _selectedItems.filter(e=> e.getAttribute("type")!="file" )
      }

      
      if(_selectedItems.length!=length) return false;

      if(base.options.multiple==false && _selectedItems.length>1) return false;
      // If select folder properties enabled, response is this folder path
      if( canSelectFolder && _selectedItems.length==0 ) return [ ("/" + path + "/").split(/\/+/).join("/")]
      
      if( _selectedItems.length==0 ) return false;

      return _selectedItems.map(e=>{
        if(e.getAttribute("type")=="file")
          return ("/" + e.getAttribute("path")).split(/\/+/).join("/")
        else 
          return ("/" + e.getAttribute("path") + "/" ).split(/\/+/).join("/") 
      })

    }

    
    function Select(){
      if(canEdit==true){
        if(fileManager.selectedItems.length==1){ 
          base.actions.edit()
        }
        return;
      }
      if(canSelect==false){
        return;
      }
      let selectable = SelectableCheck();
      if( selectable ){
        Exit(selectable)
      }
    }

    function Exit(rootPaths){
      thens.forEach(e=>e( rootPaths ))
      base.modal.close();
      window.removeEventListener("keydown",Shortcuts)
    }

    function UpdateVisibleFileItems(){
      let search = base.elements.headButtons.searchInput.innerText;
      let items = Array.from( base.elements.content.files.querySelectorAll("web-editable--file-manager--item") )
      items.forEach(e=>{
        if(search==""){
          e.style.display = null;
        }else{
          if(e.getAttribute("name").toLowerCase().includes(search.toLowerCase())){
            e.style.display = null;
          }else{
            e.style.display = "none";
          }
        }
      })
      fileManager.selectedItems = fileManager.selectedItems.filter(e=>e.style.display!="none")
    }


    function UpdateSelectedFileItems(){
      // Deselect All Item
      base.elements.content.files.querySelectorAll("web-editable--file-manager--item").forEach(e=>e.classList.remove("selected"))
      // If mode is rename exit
      if(base.mode=="rename") return;
      // Get Unique Array
      fileManager.selectedItems = Distinct( fileManager.selectedItems.filter(e=>e!=null) )
      // Add all selected item .selected class
      fileManager.selectedItems.forEach(e=>{ e.classList.add("selected") })
      
      UpdateContextMenuItems();
      // Update Selectable Button
      if(base.elements.footer.selectButton) base.elements.footer.selectButton.className=SelectableCheck()?"":"disabled"
      // Update Save File Name
      if(options.type=="save" && fileManager.selectedItems.length==1) base.elements.footer.fileName.innerText = fileManager.selectedItems[0].getAttribute("name")
    }

    /** Select File Item  */
    base.elements.content.files.addEventListener("click",function(e){
      // Find Item
      let item = Parents(e.target).find(e=>e.tagName.toLowerCase()=="web-editable--file-manager--item")
      if( item ){ 
        if(e.shiftKey && fileManager.selectedItems.length>0){ // Select Multiple with Shift
          let startIndex = IndexOf(fileManager.selectedItems[0])
          let currIndex = IndexOf(item)
          let start = Math.min(startIndex,currIndex)
          let end = Math.max(startIndex,currIndex)
          for (let index = start; index <= end; index++) {
            const element = base.elements.content.files.children[index];
            if(element){
              fileManager.selectedItems.push(element)
            }
          }
          fileManager.selectedItems = Distinct(fileManager.selectedItems)
        }else if(e.ctrlKey){ // Select Multiple with Ctrl
          if(fileManager.selectedItems.indexOf(item)==-1){
            fileManager.selectedItems.push(item)
          }else{
            fileManager.selectedItems.splice(fileManager.selectedItems.indexOf(item),1)
          }
        }else{ // Select Single
          fileManager.selectedItems = [item]
        }
      }else{ // Dont Select Any Item
        fileManager.selectedItems = []
      }
      UpdateSelectedFileItems()
      base.elements.contextMenu.parent.style.display="none"
    })

    //---                    Update Context Menu Items                ----//
    /** Update Context Menu items enable & disable state */
    function UpdateContextMenuItems(){
      /*
      // TODO: REMOVE
      // select
      if(type=="folder" && fileManager.selectedItems.length>0){
        base.elements.contextMenu.select.className=""  
      }
      if(type!="folder" && fileManager.selectedItems.length==0){
        base.elements.contextMenu.select.className="disabled"
      }
      if(type=="folder" && fileManager.selectedItems.length==1){
        base.elements.contextMenu.select.className=""  
      }
      if(type!="folder" && fileManager.selectedItems.length==0){
        base.elements.contextMenu.select.className="disabled"
      }
      */

      // edit
      if(fileManager.selectedItems.length==1 && fileManager.selectedItems[0].getAttribute("type")=="file"){
        base.elements.contextMenu.edit.className=""
      }else{
        base.elements.contextMenu.edit.className="disabled"
      }

      // newFolder
      base.elements.contextMenu.newFolder.className = fileManager.selectedItems.length > 0 ? "disabled" : "";
      // newFile
      base.elements.contextMenu.newFile.className = fileManager.selectedItems.length > 0 ? "disabled" : "";
      // convert
      base.elements.contextMenu.convert.className = (fileManager.selectedItems.length==1 && [".png",".jpg",".jpeg",".gif",".bmp",".webp"].some(e=>fileManager.selectedItems[0].getAttribute("name").endsWith(e) ) )  ? "" : "disabled";

       


      // zip & unzip
      if(fileManager.selectedItems.length>0){
        base.elements.contextMenu.zip.className=""
      }else{
        base.elements.contextMenu.zip.className="disabled"
      }

      if(fileManager.selectedItems.length==1 && fileManager.selectedItems[0].getAttribute("type")=="file" && 
        ["zip","tar","gz"].some( e=>fileManager.selectedItems[0].getAttribute("name").endsWith("."+e) )
      ){
        base.elements.contextMenu.unzip.className=""
      }else{
        base.elements.contextMenu.unzip.className="disabled"
      }

      // paste & overwrite
      if(lastCommand!=null &&  fileManager.selectedItems.length==1 && fileManager.selectedItems[0].getAttribute("type")=="folder"  ){
        base.elements.contextMenu.paste.className=""
        base.elements.contextMenu.overwrite.className=""
      }else if(lastCommand!=null &&  fileManager.selectedItems.length==0){
        base.elements.contextMenu.paste.className=""
        base.elements.contextMenu.overwrite.className=""
      }else{
        base.elements.contextMenu.paste.className="disabled"
        base.elements.contextMenu.overwrite.className="disabled"
      }

      // rename
      if(fileManager.selectedItems.length==1){
        base.elements.contextMenu.rename.className=""
      }else{
        base.elements.contextMenu.rename.className="disabled"
      }

      // download
      if(fileManager.selectedItems.length==1 &&  fileManager.selectedItems[0].getAttribute("type")=="file"  ){
        base.elements.contextMenu.download.className=""
      }else{
        base.elements.contextMenu.download.className="disabled"
      }
      
      // color
      if(fileManager.selectedItems.length==1){
        base.elements.contextMenu.color.className=""
      }else{
        base.elements.contextMenu.color.className="disabled"
      }

      // cut, copy, delete
      if( fileManager.selectedItems.length==0 ){
        base.elements.contextMenu.cut.className="disabled"
        base.elements.contextMenu.copy.className="disabled"
        base.elements.contextMenu.delete.className="disabled"
      }else{
        base.elements.contextMenu.cut.className=""
        base.elements.contextMenu.copy.className=""
        base.elements.contextMenu.delete.className=""
      }
    }

    /** Context Menu  */
    base.elements.content.files.addEventListener("contextmenu", function (e) {

      let item = Parents(e.target).find(e => e.tagName.toLowerCase() == "web-editable--file-manager--item")
      if (fileManager.selectedItems.indexOf(item) == -1) {
        fileManager.selectedItems = [item]
        UpdateSelectedFileItems()
      }
      UpdateContextMenuItems();
      // Update Context Menu Position & Visibility
      let contextMenu = base.elements.contextMenu.parent
      contextMenu.style.display = null
      if (e.clientX + contextMenu.offsetWidth > window.innerWidth) {
        contextMenu.style.left = e.clientX - contextMenu.offsetWidth + "px"
      } else {
        contextMenu.style.left = e.clientX + "px"
      }
      if (e.clientY + contextMenu.offsetHeight > window.innerHeight) {
        contextMenu.style.top = e.clientY - contextMenu.offsetHeight + "px"
        contextMenu.style.top = (window.innerHeight - contextMenu.offsetHeight - 10 )  + "px"
      } else {
        contextMenu.style.top = e.clientY + "px"
      }

      e.preventDefault();
    })

    /** On Dbl Click Enter the Folder */
    base.elements.content.files.addEventListener("dblclick",function(e){
      let folder = Parents(e.target).find(e=>e.tagName.toLowerCase()=="web-editable--file-manager--item" && e.getAttribute("type")=="folder" )
      if( folder ){
        Dir(path+"/"+folder.getAttribute("name"))
      }
      let item = Parents(e.target).find(e=>e.tagName.toLowerCase()=="web-editable--file-manager--item" && e.getAttribute("type")=="file" )
      if( item ){
        Select();
      }
    })
    
    /** Address Bar Click */
    base.elements.content.addressBar.addEventListener("click",function(e){
      base.elements.contextMenu.parent.style.display="none"
      let item = Parents(e.target).find(e=>e.tagName.toLowerCase()=="web-editable--file-manager--address-bar-item")
      if(item){
        Dir(item.getAttribute("path"))
      }
    })

    let _keyDownIndex = -1;
    let _keyDownCode = "";
    window.addEventListener("keydown", function (e) {
      if(!base.elements.content.parent.isConnected) return;
      if(e.target.hasAttribute("contenteditable")) return;
      let key = e.key;
      if(key.length!=1) return;
      if(e.altKey || e.metaKey || e.shiftKey || e.ctrlKey) return;
      if(e.target.tagName.toLowerCase()=="input" || e.target.tagName.toLowerCase()=="textarea" ) return;
      if(key!=_keyDownCode) _keyDownIndex=-1;
      _keyDownCode = key;
      _keyDownIndex++;
      
      let founded = Array.from(fileManager.elements.content.files.children).filter((el)=>{
        return el.querySelector("web-editable--file-manager--item-name").textContent[0].toLocaleLowerCase() == key.toLocaleLowerCase()
      })

      //- for repeat searching
      if(founded.length==_keyDownIndex) _keyDownIndex = 0;
      
      if(founded.length>0 && founded[_keyDownIndex]!=null){
        let el = founded[_keyDownIndex];
        Array.from(base.elements.content.parent.querySelectorAll("web-editable--file-manager--item")).map(e=>e.classList.remove("selected"));
        el.classList.add("selected")
        fileManager.selectedItems = [el]
        UpdateSelectedFileItems()
        fileManager.selectedItems[0].scrollIntoViewIfNeeded()
      }
    })
    window.addEventListener("click",function(e){
      if(!base.elements.content.parent.isConnected) return;
       _keyDownIndex=-1;
    })
    

    function Dir(_path,selected=[]){
      _keyDownIndex=-1;
      base.mode = "view"
      fileManager.elements.content.files.focus()
      Post({
        action:"command",
        command:"dir",
        parameters: [_path]
      }).then(res=>{
        if(res.status=="success"){
          
          if(res.data.list.folders.length==0 && res.data.list.files.length==0){
            base.elements.content.files.innerHTML="<web-editable--file-manager--files-empty>"+FileManager.Language.folderEmpty+"</web-editable--file-manager--files-empty>"
          }else{
            // Sort folders with name
            res.data.list.folders.sort((a,b)=>{
              if(a.name<b.name) return -1;
              if(a.name>b.name) return 1;
              return 0;
            })
            res.data.list.files.sort((a,b)=>{
              if(a.name<b.name) return -1;
              if(a.name>b.name) return 1;
              return 0;
            })
            // Hide Files .dot files
            if(localStorage.getItem("web-editable--file-manager--show-hidden-files")=="1"){
              res.data.list.folders = res.data.list.folders.filter(e=>e.name==".trash" || !e.name.startsWith("."))
              res.data.list.files = res.data.list.files.filter(e=>!e.name.startsWith("."))
            }

            let folders = res.data.list.folders.map(e=>{
              if(options.hideThumbnailFolder && e.name==".thumbnail" ) return "";
              let _path_ = (res.data.path+"/"+e.name).split(/\/+/).join("/")
              let color = localStorage.getItem("file-manager-color"+_path_);

              let localeTime = (new Date(e.time)).toLocaleDateString() + " " + (new Date(e.time)).toLocaleTimeString()
              return `<web-editable--file-manager--item type="folder" folder="${res.data.path}" path="${_path_}" inode="${e.inode}" title="${e.name}" name="${e.name}" ${color?'style="color:'+color+'"' : ""}>
              <web-editable--file-manager--item-icon ${color?'style="color:'+color+'"' : ""}>${_path_=="/.trash" ? FileManager.Icons.trash : FileManager.Icons.folderIcon}</web-editable--file-manager--item-icon>
              <web-editable--file-manager--item-name>${e.name}</web-editable--file-manager--item-name>
              <web-editable--file-manager--item-size>${ e.size!="" ? FileSize(e.size) : "" }</web-editable--file-manager--item-size>
              <web-editable--file-manager--item-date>${localeTime}</web-editable--file-manager--item-date>
            </web-editable--file-manager--item>`}).join("")
  
            let files = res.data.list.files.map(e=>{
              // Filter
              if(base.options.accept=="" || base.options.accept==null) return "";
              if(base.options.accept!="*"){
                let regexpText = "("+base.options.accept.split(",").map(e=>e.trim()).filter(e=>e!="").map(e=>".*"+e).join(",").replaceAll(".","\\.").replaceAll(",","|")+")$"
                let regExp = new RegExp(regexpText)
                if( e.name.match( regExp ) == null) return "";
              }

              let localeTime = (new Date(e.time)).toLocaleDateString() + " " + (new Date(e.time)).toLocaleTimeString()
              let icon = FileManager.Icons.customFileIcon(e.name);

              let _path_ = (res.data.path+"/"+e.name).split(/\/+/).join("/")
              let color = localStorage.getItem("file-manager-color"+_path_);
              

              if(e.thumbnail){
                let imagePath = base.backEndRoot + "?action=command&command=image&parameters="+Encode( (_path+"/"+e.thumbnail).split(/\/+/).join("/") )
                icon = `<img src='${ imagePath }' width="24" height="24" style="width:1em;height:1em;"/>`;
              }
              if(e.name.toLowerCase().endsWith(".svg")){
                let imagePath = base.backEndRoot + "?action=command&command=image&parameters="+Encode( (_path+"/"+e.name).split(/\/+/).join("/") )
                icon = `<img src='${ imagePath }' width="24" height="24" style="width:1em;height:1em;"/>`;
              }
              return `<web-editable--file-manager--item type="file" folder="${res.data.path}" path="${_path_}" inode="${e.inode}" title="${e.name}" name="${e.name}" ${color?'style="color:'+color+'"' : ""}>
              <web-editable--file-manager--item-icon style='color: var(--web-editable-main);'>${icon}</web-editable--file-manager--item-icon>
              <web-editable--file-manager--item-name>${e.name}</web-editable--file-manager--item-name>
              <web-editable--file-manager--item-size>${ FileSize(e.size) }</web-editable--file-manager--item-size>
              <web-editable--file-manager--item-date>${localeTime}</web-editable--file-manager--item-date>
            </web-editable--file-manager--item>` }).join("")
  
            base.elements.content.files.innerHTML = folders+files;
          }
          

          path = _path.split(/\/+/).join("/");
          base.emit("dir",path)
          inode = res.data.inode;
          
          localStorage.setItem("web-editable--file-manager--last-path",path)

          base.elements.content.addressBar.innerHTML = `<web-editable--file-manager--address-bar-item path="/">${FileManager.Icons.home}</web-editable--file-manager--address-bar-item>`
          base.elements.content.addressBar.innerHTML += _path.split("/").filter(e=>e.trim()!="").map((e,i,a)=>{
            return `<web-editable--file-manager--address-bar-item path="/${a.slice(0,i+1).join("/")}">${e}</web-editable--file-manager--address-bar-item>`
          }).join("");

          fileManager.selectedItems = []
          base.elements.content.files.querySelectorAll("web-editable--file-manager--item").forEach(e=>{
            if(selected.indexOf(e.getAttribute("name"))!=-1){
              fileManager.selectedItems.push(e)
            }
          })
          UpdateSelectedFileItems();
          UpdateVisibleFileItems();
        }else{
          if(_path!="/"){
            Dir("/")
          }
        }
      });
    }

    base.dir = Dir;

    //Dir( localStorage.getItem("web-editable--file-manager--last-path") || "/")
    Dir( options.path )


    modal = FileManager.ModalView({
      id:options.id,
      icon: FileManager.Icons.folder,
      title: base.options.title,
      menu: base.elements.headButtons.parent,
      body: base.elements.content.parent,
      footer:base.elements.footer.parent,
      closeButton:options.closeButton,
      theme:options.theme
    })
    base.modal=modal;
    

    modal.dom.querySelector("web-editable--modal-view-background").style.backgroundImage = "url("+(localStorage.getItem("web-editable--file-manager--image") || "../background.png")+")"
    modal.dom.querySelector("web-editable--modal-view-background").style.opacity = localStorage.getItem("web-editable--file-manager--image-opacity")


    FileManager.instance = base;
    modal.dom.append(base.elements.contextMenu.parent)

    return base;
    
  }
    
    
  /*!-----------------------------------------------------------
  * Copyright (c) Microsoft Corporation. All rights reserved.
  * Version: 0.31.1(5a1b4999493d49c857497ad481d73a737439f305)
  * Released under the MIT license
  * https://github.com/microsoft/vscode/blob/main/LICENSE.txt
  *-----------------------------------------------------------*/
  var _amdLoaderGlobal=this,_commonjsGlobal=typeof global=="object"?global:{},AMDLoader;(function(l){l.global=_amdLoaderGlobal;var E=function(){function v(){this._detected=!1,this._isWindows=!1,this._isNode=!1,this._isElectronRenderer=!1,this._isWebWorker=!1,this._isElectronNodeIntegrationWebWorker=!1}return Object.defineProperty(v.prototype,"isWindows",{get:function(){return this._detect(),this._isWindows},enumerable:!1,configurable:!0}),Object.defineProperty(v.prototype,"isNode",{get:function(){return this._detect(),this._isNode},enumerable:!1,configurable:!0}),Object.defineProperty(v.prototype,"isElectronRenderer",{get:function(){return this._detect(),this._isElectronRenderer},enumerable:!1,configurable:!0}),Object.defineProperty(v.prototype,"isWebWorker",{get:function(){return this._detect(),this._isWebWorker},enumerable:!1,configurable:!0}),Object.defineProperty(v.prototype,"isElectronNodeIntegrationWebWorker",{get:function(){return this._detect(),this._isElectronNodeIntegrationWebWorker},enumerable:!1,configurable:!0}),v.prototype._detect=function(){this._detected||(this._detected=!0,this._isWindows=v._isWindows(),this._isNode=typeof module!="undefined"&&!!module.exports,this._isElectronRenderer=typeof process!="undefined"&&typeof process.versions!="undefined"&&typeof process.versions.electron!="undefined"&&process.type==="renderer",this._isWebWorker=typeof l.global.importScripts=="function",this._isElectronNodeIntegrationWebWorker=this._isWebWorker&&typeof process!="undefined"&&typeof process.versions!="undefined"&&typeof process.versions.electron!="undefined"&&process.type==="worker")},v._isWindows=function(){return typeof navigator!="undefined"&&navigator.userAgent&&navigator.userAgent.indexOf("Windows")>=0?!0:typeof process!="undefined"?process.platform==="win32":!1},v}();l.Environment=E})(AMDLoader||(AMDLoader={}));var AMDLoader;(function(l){var E=function(){function a(n,_,s){this.type=n,this.detail=_,this.timestamp=s}return a}();l.LoaderEvent=E;var v=function(){function a(n){this._events=[new E(1,"",n)]}return a.prototype.record=function(n,_){this._events.push(new E(n,_,l.Utilities.getHighPerformanceTimestamp()))},a.prototype.getEvents=function(){return this._events},a}();l.LoaderEventRecorder=v;var g=function(){function a(){}return a.prototype.record=function(n,_){},a.prototype.getEvents=function(){return[]},a.INSTANCE=new a,a}();l.NullLoaderEventRecorder=g})(AMDLoader||(AMDLoader={}));var AMDLoader;(function(l){var E=function(){function v(){}return v.fileUriToFilePath=function(g,a){if(a=decodeURI(a).replace(/%23/g,"#"),g){if(/^file:\/\/\//.test(a))return a.substr(8);if(/^file:\/\//.test(a))return a.substr(5)}else if(/^file:\/\//.test(a))return a.substr(7);return a},v.startsWith=function(g,a){return g.length>=a.length&&g.substr(0,a.length)===a},v.endsWith=function(g,a){return g.length>=a.length&&g.substr(g.length-a.length)===a},v.containsQueryString=function(g){return/^[^\#]*\?/gi.test(g)},v.isAbsolutePath=function(g){return/^((http:\/\/)|(https:\/\/)|(file:\/\/)|(\/))/.test(g)},v.forEachProperty=function(g,a){if(g){var n=void 0;for(n in g)g.hasOwnProperty(n)&&a(n,g[n])}},v.isEmpty=function(g){var a=!0;return v.forEachProperty(g,function(){a=!1}),a},v.recursiveClone=function(g){if(!g||typeof g!="object"||g instanceof RegExp||!Array.isArray(g)&&Object.getPrototypeOf(g)!==Object.prototype)return g;var a=Array.isArray(g)?[]:{};return v.forEachProperty(g,function(n,_){_&&typeof _=="object"?a[n]=v.recursiveClone(_):a[n]=_}),a},v.generateAnonymousModule=function(){return"===anonymous"+v.NEXT_ANONYMOUS_ID+++"==="},v.isAnonymousModule=function(g){return v.startsWith(g,"===anonymous")},v.getHighPerformanceTimestamp=function(){return this.PERFORMANCE_NOW_PROBED||(this.PERFORMANCE_NOW_PROBED=!0,this.HAS_PERFORMANCE_NOW=l.global.performance&&typeof l.global.performance.now=="function"),this.HAS_PERFORMANCE_NOW?l.global.performance.now():Date.now()},v.NEXT_ANONYMOUS_ID=1,v.PERFORMANCE_NOW_PROBED=!1,v.HAS_PERFORMANCE_NOW=!1,v}();l.Utilities=E})(AMDLoader||(AMDLoader={}));var AMDLoader;(function(l){function E(a){if(a instanceof Error)return a;var n=new Error(a.message||String(a)||"Unknown Error");return a.stack&&(n.stack=a.stack),n}l.ensureError=E;var v=function(){function a(){}return a.validateConfigurationOptions=function(n){function _(e){if(e.phase==="loading"){console.error('Loading "'+e.moduleId+'" failed'),console.error(e),console.error("Here are the modules that depend on it:"),console.error(e.neededBy);return}if(e.phase==="factory"){console.error('The factory method of "'+e.moduleId+'" has thrown an exception'),console.error(e);return}}if(n=n||{},typeof n.baseUrl!="string"&&(n.baseUrl=""),typeof n.isBuild!="boolean"&&(n.isBuild=!1),typeof n.paths!="object"&&(n.paths={}),typeof n.config!="object"&&(n.config={}),typeof n.catchError=="undefined"&&(n.catchError=!1),typeof n.recordStats=="undefined"&&(n.recordStats=!1),typeof n.urlArgs!="string"&&(n.urlArgs=""),typeof n.onError!="function"&&(n.onError=_),Array.isArray(n.ignoreDuplicateModules)||(n.ignoreDuplicateModules=[]),n.baseUrl.length>0&&(l.Utilities.endsWith(n.baseUrl,"/")||(n.baseUrl+="/")),typeof n.cspNonce!="string"&&(n.cspNonce=""),typeof n.preferScriptTags=="undefined"&&(n.preferScriptTags=!1),Array.isArray(n.nodeModules)||(n.nodeModules=[]),n.nodeCachedData&&typeof n.nodeCachedData=="object"&&(typeof n.nodeCachedData.seed!="string"&&(n.nodeCachedData.seed="seed"),(typeof n.nodeCachedData.writeDelay!="number"||n.nodeCachedData.writeDelay<0)&&(n.nodeCachedData.writeDelay=1e3*7),!n.nodeCachedData.path||typeof n.nodeCachedData.path!="string")){var s=E(new Error("INVALID cached data configuration, 'path' MUST be set"));s.phase="configuration",n.onError(s),n.nodeCachedData=void 0}return n},a.mergeConfigurationOptions=function(n,_){n===void 0&&(n=null),_===void 0&&(_=null);var s=l.Utilities.recursiveClone(_||{});return l.Utilities.forEachProperty(n,function(e,t){e==="ignoreDuplicateModules"&&typeof s.ignoreDuplicateModules!="undefined"?s.ignoreDuplicateModules=s.ignoreDuplicateModules.concat(t):e==="paths"&&typeof s.paths!="undefined"?l.Utilities.forEachProperty(t,function(r,i){return s.paths[r]=i}):e==="config"&&typeof s.config!="undefined"?l.Utilities.forEachProperty(t,function(r,i){return s.config[r]=i}):s[e]=l.Utilities.recursiveClone(t)}),a.validateConfigurationOptions(s)},a}();l.ConfigurationOptionsUtil=v;var g=function(){function a(n,_){if(this._env=n,this.options=v.mergeConfigurationOptions(_),this._createIgnoreDuplicateModulesMap(),this._createNodeModulesMap(),this._createSortedPathsRules(),this.options.baseUrl===""){if(this.options.nodeRequire&&this.options.nodeRequire.main&&this.options.nodeRequire.main.filename&&this._env.isNode){var s=this.options.nodeRequire.main.filename,e=Math.max(s.lastIndexOf("/"),s.lastIndexOf("\\"));this.options.baseUrl=s.substring(0,e+1)}if(this.options.nodeMain&&this._env.isNode){var s=this.options.nodeMain,e=Math.max(s.lastIndexOf("/"),s.lastIndexOf("\\"));this.options.baseUrl=s.substring(0,e+1)}}}return a.prototype._createIgnoreDuplicateModulesMap=function(){this.ignoreDuplicateModulesMap={};for(var n=0;n<this.options.ignoreDuplicateModules.length;n++)this.ignoreDuplicateModulesMap[this.options.ignoreDuplicateModules[n]]=!0},a.prototype._createNodeModulesMap=function(){this.nodeModulesMap=Object.create(null);for(var n=0,_=this.options.nodeModules;n<_.length;n++){var s=_[n];this.nodeModulesMap[s]=!0}},a.prototype._createSortedPathsRules=function(){var n=this;this.sortedPathsRules=[],l.Utilities.forEachProperty(this.options.paths,function(_,s){Array.isArray(s)?n.sortedPathsRules.push({from:_,to:s}):n.sortedPathsRules.push({from:_,to:[s]})}),this.sortedPathsRules.sort(function(_,s){return s.from.length-_.from.length})},a.prototype.cloneAndMerge=function(n){return new a(this._env,v.mergeConfigurationOptions(n,this.options))},a.prototype.getOptionsLiteral=function(){return this.options},a.prototype._applyPaths=function(n){for(var _,s=0,e=this.sortedPathsRules.length;s<e;s++)if(_=this.sortedPathsRules[s],l.Utilities.startsWith(n,_.from)){for(var t=[],r=0,i=_.to.length;r<i;r++)t.push(_.to[r]+n.substr(_.from.length));return t}return[n]},a.prototype._addUrlArgsToUrl=function(n){return l.Utilities.containsQueryString(n)?n+"&"+this.options.urlArgs:n+"?"+this.options.urlArgs},a.prototype._addUrlArgsIfNecessaryToUrl=function(n){return this.options.urlArgs?this._addUrlArgsToUrl(n):n},a.prototype._addUrlArgsIfNecessaryToUrls=function(n){if(this.options.urlArgs)for(var _=0,s=n.length;_<s;_++)n[_]=this._addUrlArgsToUrl(n[_]);return n},a.prototype.moduleIdToPaths=function(n){if(this._env.isNode){var _=this.nodeModulesMap[n]===!0||this.options.amdModulesPattern instanceof RegExp&&!this.options.amdModulesPattern.test(n);if(_)return this.isBuild()?["empty:"]:["node|"+n]}var s=n,e;if(!l.Utilities.endsWith(s,".js")&&!l.Utilities.isAbsolutePath(s)){e=this._applyPaths(s);for(var t=0,r=e.length;t<r;t++)this.isBuild()&&e[t]==="empty:"||(l.Utilities.isAbsolutePath(e[t])||(e[t]=this.options.baseUrl+e[t]),!l.Utilities.endsWith(e[t],".js")&&!l.Utilities.containsQueryString(e[t])&&(e[t]=e[t]+".js"))}else!l.Utilities.endsWith(s,".js")&&!l.Utilities.containsQueryString(s)&&(s=s+".js"),e=[s];return this._addUrlArgsIfNecessaryToUrls(e)},a.prototype.requireToUrl=function(n){var _=n;return l.Utilities.isAbsolutePath(_)||(_=this._applyPaths(_)[0],l.Utilities.isAbsolutePath(_)||(_=this.options.baseUrl+_)),this._addUrlArgsIfNecessaryToUrl(_)},a.prototype.isBuild=function(){return this.options.isBuild},a.prototype.isDuplicateMessageIgnoredFor=function(n){return this.ignoreDuplicateModulesMap.hasOwnProperty(n)},a.prototype.getConfigForModule=function(n){if(this.options.config)return this.options.config[n]},a.prototype.shouldCatchError=function(){return this.options.catchError},a.prototype.shouldRecordStats=function(){return this.options.recordStats},a.prototype.onError=function(n){this.options.onError(n)},a}();l.Configuration=g})(AMDLoader||(AMDLoader={}));var AMDLoader;(function(l){var E=function(){function e(t){this._env=t,this._scriptLoader=null,this._callbackMap={}}return e.prototype.load=function(t,r,i,o){var u=this;if(!this._scriptLoader)if(this._env.isWebWorker)this._scriptLoader=new a;else if(this._env.isElectronRenderer){var c=t.getConfig().getOptionsLiteral().preferScriptTags;c?this._scriptLoader=new v:this._scriptLoader=new n(this._env)}else this._env.isNode?this._scriptLoader=new n(this._env):this._scriptLoader=new v;var f={callback:i,errorback:o};if(this._callbackMap.hasOwnProperty(r)){this._callbackMap[r].push(f);return}this._callbackMap[r]=[f],this._scriptLoader.load(t,r,function(){return u.triggerCallback(r)},function(p){return u.triggerErrorback(r,p)})},e.prototype.triggerCallback=function(t){var r=this._callbackMap[t];delete this._callbackMap[t];for(var i=0;i<r.length;i++)r[i].callback()},e.prototype.triggerErrorback=function(t,r){var i=this._callbackMap[t];delete this._callbackMap[t];for(var o=0;o<i.length;o++)i[o].errorback(r)},e}(),v=function(){function e(){}return e.prototype.attachListeners=function(t,r,i){var o=function(){t.removeEventListener("load",u),t.removeEventListener("error",c)},u=function(f){o(),r()},c=function(f){o(),i(f)};t.addEventListener("load",u),t.addEventListener("error",c)},e.prototype.load=function(t,r,i,o){if(/^node\|/.test(r)){var u=t.getConfig().getOptionsLiteral(),c=_(t.getRecorder(),u.nodeRequire||l.global.nodeRequire),f=r.split("|"),p=null;try{p=c(f[1])}catch(m){o(m);return}t.enqueueDefineAnonymousModule([],function(){return p}),i()}else{var d=document.createElement("script");d.setAttribute("async","async"),d.setAttribute("type","text/javascript"),this.attachListeners(d,i,o);var y=t.getConfig().getOptionsLiteral().trustedTypesPolicy;y&&(r=y.createScriptURL(r)),d.setAttribute("src",r);var h=t.getConfig().getOptionsLiteral().cspNonce;h&&d.setAttribute("nonce",h),document.getElementsByTagName("head")[0].appendChild(d)}},e}();function g(e){var t=e.getConfig().getOptionsLiteral().trustedTypesPolicy;try{var r=t?self.eval(t.createScript("","true")):new Function("true");return r.call(self),!0}catch(i){return!1}}var a=function(){function e(){this._cachedCanUseEval=null}return e.prototype._canUseEval=function(t){return this._cachedCanUseEval===null&&(this._cachedCanUseEval=g(t)),this._cachedCanUseEval},e.prototype.load=function(t,r,i,o){if(/^node\|/.test(r)){var u=t.getConfig().getOptionsLiteral(),c=_(t.getRecorder(),u.nodeRequire||l.global.nodeRequire),f=r.split("|"),p=null;try{p=c(f[1])}catch(h){o(h);return}t.enqueueDefineAnonymousModule([],function(){return p}),i()}else{var d=t.getConfig().getOptionsLiteral().trustedTypesPolicy,y=/^((http:)|(https:)|(file:))/.test(r)&&r.substring(0,self.origin.length)!==self.origin;if(!y&&this._canUseEval(t)){fetch(r).then(function(h){if(h.status!==200)throw new Error(h.statusText);return h.text()}).then(function(h){h=h+`
  //# sourceURL=`+r;var m=d?self.eval(d.createScript("",h)):new Function(h);m.call(self),i()}).then(void 0,o);return}try{d&&(r=d.createScriptURL(r)),importScripts(r),i()}catch(h){o(h)}}},e}(),n=function(){function e(t){this._env=t,this._didInitialize=!1,this._didPatchNodeRequire=!1}return e.prototype._init=function(t){this._didInitialize||(this._didInitialize=!0,this._fs=t("fs"),this._vm=t("vm"),this._path=t("path"),this._crypto=t("crypto"))},e.prototype._initNodeRequire=function(t,r){var i=r.getConfig().getOptionsLiteral().nodeCachedData;if(!i||this._didPatchNodeRequire)return;this._didPatchNodeRequire=!0;var o=this,u=t("module");function c(f){var p=f.constructor,d=function(h){try{return f.require(h)}finally{}};return d.resolve=function(h,m){return p._resolveFilename(h,f,!1,m)},d.resolve.paths=function(h){return p._resolveLookupPaths(h,f)},d.main=process.mainModule,d.extensions=p._extensions,d.cache=p._cache,d}u.prototype._compile=function(f,p){var d=u.wrap(f.replace(/^#!.*/,"")),y=r.getRecorder(),h=o._getCachedDataPath(i,p),m={filename:p},P;try{var I=o._fs.readFileSync(h);P=I.slice(0,16),m.cachedData=I.slice(16),y.record(60,h)}catch(M){y.record(61,h)}var b=new o._vm.Script(d,m),R=b.runInThisContext(m),U=o._path.dirname(p),w=c(this),O=[this.exports,w,this,p,U,process,_commonjsGlobal,Buffer],C=R.apply(this.exports,O);return o._handleCachedData(b,d,h,!m.cachedData,r),o._verifyCachedData(b,d,h,P,r),C}},e.prototype.load=function(t,r,i,o){var u=this,c=t.getConfig().getOptionsLiteral(),f=_(t.getRecorder(),c.nodeRequire||l.global.nodeRequire),p=c.nodeInstrumenter||function(R){return R};this._init(f),this._initNodeRequire(f,t);var d=t.getRecorder();if(/^node\|/.test(r)){var y=r.split("|"),h=null;try{h=f(y[1])}catch(R){o(R);return}t.enqueueDefineAnonymousModule([],function(){return h}),i()}else{r=l.Utilities.fileUriToFilePath(this._env.isWindows,r);var m=this._path.normalize(r),P=this._getElectronRendererScriptPathOrUri(m),I=Boolean(c.nodeCachedData),b=I?this._getCachedDataPath(c.nodeCachedData,r):void 0;this._readSourceAndCachedData(m,b,d,function(R,U,w,O){if(R){o(R);return}var C;U.charCodeAt(0)===e._BOM?C=e._PREFIX+U.substring(1)+e._SUFFIX:C=e._PREFIX+U+e._SUFFIX,C=p(C,m);var M={filename:P,cachedData:w},N=u._createAndEvalScript(t,C,M,i,o);u._handleCachedData(N,C,b,I&&!w,t),u._verifyCachedData(N,C,b,O,t)})}},e.prototype._createAndEvalScript=function(t,r,i,o,u){var c=t.getRecorder();c.record(31,i.filename);var f=new this._vm.Script(r,i),p=f.runInThisContext(i),d=t.getGlobalAMDDefineFunc(),y=!1,h=function(){return y=!0,d.apply(null,arguments)};return h.amd=d.amd,p.call(l.global,t.getGlobalAMDRequireFunc(),h,i.filename,this._path.dirname(i.filename)),c.record(32,i.filename),y?o():u(new Error("Didn't receive define call in "+i.filename+"!")),f},e.prototype._getElectronRendererScriptPathOrUri=function(t){if(!this._env.isElectronRenderer)return t;var r=t.match(/^([a-z])\:(.*)/i);return r?"file:///"+(r[1].toUpperCase()+":"+r[2]).replace(/\\/g,"/"):"file://"+t},e.prototype._getCachedDataPath=function(t,r){var i=this._crypto.createHash("md5").update(r,"utf8").update(t.seed,"utf8").update(process.arch,"").digest("hex"),o=this._path.basename(r).replace(/\.js$/,"");return this._path.join(t.path,o+"-"+i+".code")},e.prototype._handleCachedData=function(t,r,i,o,u){var c=this;t.cachedDataRejected?this._fs.unlink(i,function(f){u.getRecorder().record(62,i),c._createAndWriteCachedData(t,r,i,u),f&&u.getConfig().onError(f)}):o&&this._createAndWriteCachedData(t,r,i,u)},e.prototype._createAndWriteCachedData=function(t,r,i,o){var u=this,c=Math.ceil(o.getConfig().getOptionsLiteral().nodeCachedData.writeDelay*(1+Math.random())),f=-1,p=0,d=void 0,y=function(){setTimeout(function(){d||(d=u._crypto.createHash("md5").update(r,"utf8").digest());var h=t.createCachedData();if(!(h.length===0||h.length===f||p>=5)){if(h.length<f){y();return}f=h.length,u._fs.writeFile(i,Buffer.concat([d,h]),function(m){m&&o.getConfig().onError(m),o.getRecorder().record(63,i),y()})}},c*Math.pow(4,p++))};y()},e.prototype._readSourceAndCachedData=function(t,r,i,o){if(!r)this._fs.readFile(t,{encoding:"utf8"},o);else{var u=void 0,c=void 0,f=void 0,p=2,d=function(y){y?o(y):--p==0&&o(void 0,u,c,f)};this._fs.readFile(t,{encoding:"utf8"},function(y,h){u=h,d(y)}),this._fs.readFile(r,function(y,h){!y&&h&&h.length>0?(f=h.slice(0,16),c=h.slice(16),i.record(60,r)):i.record(61,r),d()})}},e.prototype._verifyCachedData=function(t,r,i,o,u){var c=this;!o||t.cachedDataRejected||setTimeout(function(){var f=c._crypto.createHash("md5").update(r,"utf8").digest();o.equals(f)||(u.getConfig().onError(new Error("FAILED TO VERIFY CACHED DATA, deleting stale '"+i+"' now, but a RESTART IS REQUIRED")),c._fs.unlink(i,function(p){p&&u.getConfig().onError(p)}))},Math.ceil(5e3*(1+Math.random())))},e._BOM=65279,e._PREFIX="(function (require, define, __filename, __dirname) { ",e._SUFFIX=`
  });`,e}();function _(e,t){if(t.__$__isRecorded)return t;var r=function(o){e.record(33,o);try{return t(o)}finally{e.record(34,o)}};return r.__$__isRecorded=!0,r}l.ensureRecordedNodeRequire=_;function s(e){return new E(e)}l.createScriptLoader=s})(AMDLoader||(AMDLoader={}));var AMDLoader;(function(l){var E=function(){function s(e){var t=e.lastIndexOf("/");t!==-1?this.fromModulePath=e.substr(0,t+1):this.fromModulePath=""}return s._normalizeModuleId=function(e){var t=e,r;for(r=/\/\.\//;r.test(t);)t=t.replace(r,"/");for(t=t.replace(/^\.\//g,""),r=/\/(([^\/])|([^\/][^\/\.])|([^\/\.][^\/])|([^\/][^\/][^\/]+))\/\.\.\//;r.test(t);)t=t.replace(r,"/");return t=t.replace(/^(([^\/])|([^\/][^\/\.])|([^\/\.][^\/])|([^\/][^\/][^\/]+))\/\.\.\//,""),t},s.prototype.resolveModule=function(e){var t=e;return l.Utilities.isAbsolutePath(t)||(l.Utilities.startsWith(t,"./")||l.Utilities.startsWith(t,"../"))&&(t=s._normalizeModuleId(this.fromModulePath+t)),t},s.ROOT=new s(""),s}();l.ModuleIdResolver=E;var v=function(){function s(e,t,r,i,o,u){this.id=e,this.strId=t,this.dependencies=r,this._callback=i,this._errorback=o,this.moduleIdResolver=u,this.exports={},this.error=null,this.exportsPassedIn=!1,this.unresolvedDependenciesCount=this.dependencies.length,this._isComplete=!1}return s._safeInvokeFunction=function(e,t){try{return{returnedValue:e.apply(l.global,t),producedError:null}}catch(r){return{returnedValue:null,producedError:r}}},s._invokeFactory=function(e,t,r,i){return e.isBuild()&&!l.Utilities.isAnonymousModule(t)?{returnedValue:null,producedError:null}:e.shouldCatchError()?this._safeInvokeFunction(r,i):{returnedValue:r.apply(l.global,i),producedError:null}},s.prototype.complete=function(e,t,r){this._isComplete=!0;var i=null;if(this._callback)if(typeof this._callback=="function"){e.record(21,this.strId);var o=s._invokeFactory(t,this.strId,this._callback,r);i=o.producedError,e.record(22,this.strId),!i&&typeof o.returnedValue!="undefined"&&(!this.exportsPassedIn||l.Utilities.isEmpty(this.exports))&&(this.exports=o.returnedValue)}else this.exports=this._callback;if(i){var u=l.ensureError(i);u.phase="factory",u.moduleId=this.strId,this.error=u,t.onError(u)}this.dependencies=null,this._callback=null,this._errorback=null,this.moduleIdResolver=null},s.prototype.onDependencyError=function(e){return this._isComplete=!0,this.error=e,this._errorback?(this._errorback(e),!0):!1},s.prototype.isComplete=function(){return this._isComplete},s}();l.Module=v;var g=function(){function s(){this._nextId=0,this._strModuleIdToIntModuleId=new Map,this._intModuleIdToStrModuleId=[],this.getModuleId("exports"),this.getModuleId("module"),this.getModuleId("require")}return s.prototype.getMaxModuleId=function(){return this._nextId},s.prototype.getModuleId=function(e){var t=this._strModuleIdToIntModuleId.get(e);return typeof t=="undefined"&&(t=this._nextId++,this._strModuleIdToIntModuleId.set(e,t),this._intModuleIdToStrModuleId[t]=e),t},s.prototype.getStrModuleId=function(e){return this._intModuleIdToStrModuleId[e]},s}(),a=function(){function s(e){this.id=e}return s.EXPORTS=new s(0),s.MODULE=new s(1),s.REQUIRE=new s(2),s}();l.RegularDependency=a;var n=function(){function s(e,t,r){this.id=e,this.pluginId=t,this.pluginParam=r}return s}();l.PluginDependency=n;var _=function(){function s(e,t,r,i,o){o===void 0&&(o=0),this._env=e,this._scriptLoader=t,this._loaderAvailableTimestamp=o,this._defineFunc=r,this._requireFunc=i,this._moduleIdProvider=new g,this._config=new l.Configuration(this._env),this._hasDependencyCycle=!1,this._modules2=[],this._knownModules2=[],this._inverseDependencies2=[],this._inversePluginDependencies2=new Map,this._currentAnonymousDefineCall=null,this._recorder=null,this._buildInfoPath=[],this._buildInfoDefineStack=[],this._buildInfoDependencies=[]}return s.prototype.reset=function(){return new s(this._env,this._scriptLoader,this._defineFunc,this._requireFunc,this._loaderAvailableTimestamp)},s.prototype.getGlobalAMDDefineFunc=function(){return this._defineFunc},s.prototype.getGlobalAMDRequireFunc=function(){return this._requireFunc},s._findRelevantLocationInStack=function(e,t){for(var r=function(m){return m.replace(/\\/g,"/")},i=r(e),o=t.split(/\n/),u=0;u<o.length;u++){var c=o[u].match(/(.*):(\d+):(\d+)\)?$/);if(c){var f=c[1],p=c[2],d=c[3],y=Math.max(f.lastIndexOf(" ")+1,f.lastIndexOf("(")+1);if(f=f.substr(y),f=r(f),f===i){var h={line:parseInt(p,10),col:parseInt(d,10)};return h.line===1&&(h.col-="(function (require, define, __filename, __dirname) { ".length),h}}}throw new Error("Could not correlate define call site for needle "+e)},s.prototype.getBuildInfo=function(){if(!this._config.isBuild())return null;for(var e=[],t=0,r=0,i=this._modules2.length;r<i;r++){var o=this._modules2[r];if(!!o){var u=this._buildInfoPath[o.id]||null,c=this._buildInfoDefineStack[o.id]||null,f=this._buildInfoDependencies[o.id];e[t++]={id:o.strId,path:u,defineLocation:u&&c?s._findRelevantLocationInStack(u,c):null,dependencies:f,shim:null,exports:o.exports}}}return e},s.prototype.getRecorder=function(){return this._recorder||(this._config.shouldRecordStats()?this._recorder=new l.LoaderEventRecorder(this._loaderAvailableTimestamp):this._recorder=l.NullLoaderEventRecorder.INSTANCE),this._recorder},s.prototype.getLoaderEvents=function(){return this.getRecorder().getEvents()},s.prototype.enqueueDefineAnonymousModule=function(e,t){if(this._currentAnonymousDefineCall!==null)throw new Error("Can only have one anonymous define call per script file");var r=null;this._config.isBuild()&&(r=new Error("StackLocation").stack||null),this._currentAnonymousDefineCall={stack:r,dependencies:e,callback:t}},s.prototype.defineModule=function(e,t,r,i,o,u){var c=this;u===void 0&&(u=new E(e));var f=this._moduleIdProvider.getModuleId(e);if(this._modules2[f]){this._config.isDuplicateMessageIgnoredFor(e)||console.warn("Duplicate definition of module '"+e+"'");return}var p=new v(f,e,this._normalizeDependencies(t,u),r,i,u);this._modules2[f]=p,this._config.isBuild()&&(this._buildInfoDefineStack[f]=o,this._buildInfoDependencies[f]=(p.dependencies||[]).map(function(d){return c._moduleIdProvider.getStrModuleId(d.id)})),this._resolve(p)},s.prototype._normalizeDependency=function(e,t){if(e==="exports")return a.EXPORTS;if(e==="module")return a.MODULE;if(e==="require")return a.REQUIRE;var r=e.indexOf("!");if(r>=0){var i=t.resolveModule(e.substr(0,r)),o=t.resolveModule(e.substr(r+1)),u=this._moduleIdProvider.getModuleId(i+"!"+o),c=this._moduleIdProvider.getModuleId(i);return new n(u,c,o)}return new a(this._moduleIdProvider.getModuleId(t.resolveModule(e)))},s.prototype._normalizeDependencies=function(e,t){for(var r=[],i=0,o=0,u=e.length;o<u;o++)r[i++]=this._normalizeDependency(e[o],t);return r},s.prototype._relativeRequire=function(e,t,r,i){if(typeof t=="string")return this.synchronousRequire(t,e);this.defineModule(l.Utilities.generateAnonymousModule(),t,r,i,null,e)},s.prototype.synchronousRequire=function(e,t){t===void 0&&(t=new E(e));var r=this._normalizeDependency(e,t),i=this._modules2[r.id];if(!i)throw new Error("Check dependency list! Synchronous require cannot resolve module '"+e+"'. This is the first mention of this module!");if(!i.isComplete())throw new Error("Check dependency list! Synchronous require cannot resolve module '"+e+"'. This module has not been resolved completely yet.");if(i.error)throw i.error;return i.exports},s.prototype.configure=function(e,t){var r=this._config.shouldRecordStats();t?this._config=new l.Configuration(this._env,e):this._config=this._config.cloneAndMerge(e),this._config.shouldRecordStats()&&!r&&(this._recorder=null)},s.prototype.getConfig=function(){return this._config},s.prototype._onLoad=function(e){if(this._currentAnonymousDefineCall!==null){var t=this._currentAnonymousDefineCall;this._currentAnonymousDefineCall=null,this.defineModule(this._moduleIdProvider.getStrModuleId(e),t.dependencies,t.callback,null,t.stack)}},s.prototype._createLoadError=function(e,t){var r=this,i=this._moduleIdProvider.getStrModuleId(e),o=(this._inverseDependencies2[e]||[]).map(function(c){return r._moduleIdProvider.getStrModuleId(c)}),u=l.ensureError(t);return u.phase="loading",u.moduleId=i,u.neededBy=o,u},s.prototype._onLoadError=function(e,t){var r=this._createLoadError(e,t);this._modules2[e]||(this._modules2[e]=new v(e,this._moduleIdProvider.getStrModuleId(e),[],function(){},null,null));for(var i=[],o=0,u=this._moduleIdProvider.getMaxModuleId();o<u;o++)i[o]=!1;var c=!1,f=[];for(f.push(e),i[e]=!0;f.length>0;){var p=f.shift(),d=this._modules2[p];d&&(c=d.onDependencyError(r)||c);var y=this._inverseDependencies2[p];if(y)for(var o=0,u=y.length;o<u;o++){var h=y[o];i[h]||(f.push(h),i[h]=!0)}}c||this._config.onError(r)},s.prototype._hasDependencyPath=function(e,t){var r=this._modules2[e];if(!r)return!1;for(var i=[],o=0,u=this._moduleIdProvider.getMaxModuleId();o<u;o++)i[o]=!1;var c=[];for(c.push(r),i[e]=!0;c.length>0;){var f=c.shift(),p=f.dependencies;if(p)for(var o=0,u=p.length;o<u;o++){var d=p[o];if(d.id===t)return!0;var y=this._modules2[d.id];y&&!i[d.id]&&(i[d.id]=!0,c.push(y))}}return!1},s.prototype._findCyclePath=function(e,t,r){if(e===t||r===50)return[e];var i=this._modules2[e];if(!i)return null;var o=i.dependencies;if(o)for(var u=0,c=o.length;u<c;u++){var f=this._findCyclePath(o[u].id,t,r+1);if(f!==null)return f.push(e),f}return null},s.prototype._createRequire=function(e){var t=this,r=function(i,o,u){return t._relativeRequire(e,i,o,u)};return r.toUrl=function(i){return t._config.requireToUrl(e.resolveModule(i))},r.getStats=function(){return t.getLoaderEvents()},r.hasDependencyCycle=function(){return t._hasDependencyCycle},r.config=function(i,o){o===void 0&&(o=!1),t.configure(i,o)},r.__$__nodeRequire=l.global.nodeRequire,r},s.prototype._loadModule=function(e){var t=this;if(!(this._modules2[e]||this._knownModules2[e])){this._knownModules2[e]=!0;var r=this._moduleIdProvider.getStrModuleId(e),i=this._config.moduleIdToPaths(r),o=/^@[^\/]+\/[^\/]+$/;this._env.isNode&&(r.indexOf("/")===-1||o.test(r))&&i.push("node|"+r);var u=-1,c=function(f){if(u++,u>=i.length)t._onLoadError(e,f);else{var p=i[u],d=t.getRecorder();if(t._config.isBuild()&&p==="empty:"){t._buildInfoPath[e]=p,t.defineModule(t._moduleIdProvider.getStrModuleId(e),[],null,null,null),t._onLoad(e);return}d.record(10,p),t._scriptLoader.load(t,p,function(){t._config.isBuild()&&(t._buildInfoPath[e]=p),d.record(11,p),t._onLoad(e)},function(y){d.record(12,p),c(y)})}};c(null)}},s.prototype._loadPluginDependency=function(e,t){var r=this;if(!(this._modules2[t.id]||this._knownModules2[t.id])){this._knownModules2[t.id]=!0;var i=function(o){r.defineModule(r._moduleIdProvider.getStrModuleId(t.id),[],o,null,null)};i.error=function(o){r._config.onError(r._createLoadError(t.id,o))},e.load(t.pluginParam,this._createRequire(E.ROOT),i,this._config.getOptionsLiteral())}},s.prototype._resolve=function(e){var t=this,r=e.dependencies;if(r)for(var i=0,o=r.length;i<o;i++){var u=r[i];if(u===a.EXPORTS){e.exportsPassedIn=!0,e.unresolvedDependenciesCount--;continue}if(u===a.MODULE){e.unresolvedDependenciesCount--;continue}if(u===a.REQUIRE){e.unresolvedDependenciesCount--;continue}var c=this._modules2[u.id];if(c&&c.isComplete()){if(c.error){e.onDependencyError(c.error);return}e.unresolvedDependenciesCount--;continue}if(this._hasDependencyPath(u.id,e.id)){this._hasDependencyCycle=!0,console.warn("There is a dependency cycle between '"+this._moduleIdProvider.getStrModuleId(u.id)+"' and '"+this._moduleIdProvider.getStrModuleId(e.id)+"'. The cyclic path follows:");var f=this._findCyclePath(u.id,e.id,0)||[];f.reverse(),f.push(u.id),console.warn(f.map(function(y){return t._moduleIdProvider.getStrModuleId(y)}).join(` => 
  `)),e.unresolvedDependenciesCount--;continue}if(this._inverseDependencies2[u.id]=this._inverseDependencies2[u.id]||[],this._inverseDependencies2[u.id].push(e.id),u instanceof n){var p=this._modules2[u.pluginId];if(p&&p.isComplete()){this._loadPluginDependency(p.exports,u);continue}var d=this._inversePluginDependencies2.get(u.pluginId);d||(d=[],this._inversePluginDependencies2.set(u.pluginId,d)),d.push(u),this._loadModule(u.pluginId);continue}this._loadModule(u.id)}e.unresolvedDependenciesCount===0&&this._onModuleComplete(e)},s.prototype._onModuleComplete=function(e){var t=this,r=this.getRecorder();if(!e.isComplete()){var i=e.dependencies,o=[];if(i)for(var u=0,c=i.length;u<c;u++){var f=i[u];if(f===a.EXPORTS){o[u]=e.exports;continue}if(f===a.MODULE){o[u]={id:e.strId,config:function(){return t._config.getConfigForModule(e.strId)}};continue}if(f===a.REQUIRE){o[u]=this._createRequire(e.moduleIdResolver);continue}var p=this._modules2[f.id];if(p){o[u]=p.exports;continue}o[u]=null}e.complete(r,this._config,o);var d=this._inverseDependencies2[e.id];if(this._inverseDependencies2[e.id]=null,d)for(var u=0,c=d.length;u<c;u++){var y=d[u],h=this._modules2[y];h.unresolvedDependenciesCount--,h.unresolvedDependenciesCount===0&&this._onModuleComplete(h)}var m=this._inversePluginDependencies2.get(e.id);if(m){this._inversePluginDependencies2.delete(e.id);for(var u=0,c=m.length;u<c;u++)this._loadPluginDependency(e.exports,m[u])}}},s}();l.ModuleManager=_})(AMDLoader||(AMDLoader={}));var define,AMDLoader;(function(l){var E=new l.Environment,v=null,g=function(s,e,t){typeof s!="string"&&(t=e,e=s,s=null),(typeof e!="object"||!Array.isArray(e))&&(t=e,e=null),e||(e=["require","exports","module"]),s?v.defineModule(s,e,t,null,null):v.enqueueDefineAnonymousModule(e,t)};g.amd={jQuery:!0};var a=function(s,e){e===void 0&&(e=!1),v.configure(s,e)},n=function(){if(arguments.length===1){if(arguments[0]instanceof Object&&!Array.isArray(arguments[0])){a(arguments[0]);return}if(typeof arguments[0]=="string")return v.synchronousRequire(arguments[0])}if((arguments.length===2||arguments.length===3)&&Array.isArray(arguments[0])){v.defineModule(l.Utilities.generateAnonymousModule(),arguments[0],arguments[1],arguments[2],null);return}throw new Error("Unrecognized require call")};n.config=a,n.getConfig=function(){return v.getConfig().getOptionsLiteral()},n.reset=function(){v=v.reset()},n.getBuildInfo=function(){return v.getBuildInfo()},n.getStats=function(){return v.getLoaderEvents()},n.define=g;function _(){if(typeof l.global.require!="undefined"||typeof require!="undefined"){var s=l.global.require||require;if(typeof s=="function"&&typeof s.resolve=="function"){var e=l.ensureRecordedNodeRequire(v.getRecorder(),s);l.global.nodeRequire=e,n.nodeRequire=e,n.__$__nodeRequire=e}}E.isNode&&!E.isElectronRenderer&&!E.isElectronNodeIntegrationWebWorker?(module.exports=n,require=n):(E.isElectronRenderer||(l.global.define=g),l.global.require=n)}l.init=_,(typeof l.global.define!="function"||!l.global.define.amd)&&(v=new l.ModuleManager(E,l.createScriptLoader(E),g,n,l.Utilities.getHighPerformanceTimestamp()),typeof l.global.require!="undefined"&&typeof l.global.require!="function"&&n.config(l.global.require),define=function(){return g.apply(null,arguments)},define.amd=g.amd,typeof doNotInitLoader=="undefined"&&_())})(AMDLoader||(AMDLoader={}));

  //# sourceMappingURL=../../min-maps/vs/loader.js.map


})();




//@ ICONS

window.FileManager = window.FileManager || {};
FileManager.Icons = {
  "code"              : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M23 10.826v2.349c-1.562 0-3 1.312-3 2.857 0 2.181 1.281 5.968-6 5.968v-2.002c4.917 0 3.966-1.6 3.966-3.967 0-2.094 1.211-3.5 2.278-4.031-1.067-.531-2.278-1.438-2.278-3.312 0-2.372.94-4.692-3.966-4.686v-2.002c7.285 0 6 4.506 6 6.688 0 1.544 1.438 2.138 3 2.138zm-19-2.138c0-2.182-1.285-6.688 6-6.688v2.002c-4.906-.007-3.966 2.313-3.966 4.686 0 1.875-1.211 2.781-2.278 3.312 1.067.531 2.278 1.938 2.278 4.031 0 2.367-.951 3.967 3.966 3.967v2.002c-7.281 0-6-3.787-6-5.969 0-1.545-1.438-2.857-3-2.857v-2.349c1.562.001 3-.593 3-2.137zm9 5.312v1.278c0 1.143-.722 2.068-1.774 2.276l-.199-.431c.487-.184.797-.773.797-1.216h-.824v-1.907h2zm0-6h-2v2h2v-2z"/></svg>`,
  "folder"            : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd" clip-rule="evenodd"><path fill="currentColor" d="M19.757 20.171c-.791.524-1.739.829-2.757.829-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5c0 1.018-.305 1.966-.829 2.757l2.829 2.829-1.414 1.414-2.829-2.829zm-7.654.829h-12.103v-20h7c1.695 1.942 2.371 3 4 3h11v7.103c-1.271-1.297-3.042-2.103-5-2.103-3.863 0-7 3.137-7 7 0 1.958.806 3.729 2.103 5zm4.897-8c1.656 0 3 1.344 3 3s-1.344 3-3 3-3-1.344-3-3 1.344-3 3-3z"/></svg>`,
  "times"             : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M23.954 21.03l-9.184-9.095 9.092-9.174-2.832-2.807-9.09 9.179-9.176-9.088-2.81 2.81 9.186 9.105-9.095 9.184 2.81 2.81 9.112-9.192 9.18 9.1z"/></svg>`,
  "newFolder"         : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor"><path d="M19.5 13c-2.483 0-4.5 2.015-4.5 4.5s2.017 4.5 4.5 4.5 4.5-2.015 4.5-4.5-2.017-4.5-4.5-4.5zm2.5 5h-2v2h-1v-2h-2v-1h2v-2h1v2h2v1zm-7.18 4h-14.82v-20h7c1.695 1.942 2.371 3 4 3h13v7.82c-.576-.554-1.252-1.006-2-1.319v-4.501h-11c-2.34 0-3.537-1.388-4.916-3h-4.084v16h11.502c.312.749.765 1.424 1.318 2z"></path></svg>`,
  "newFile"           : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M18.5 15c-2.483 0-4.5 2.015-4.5 4.5s2.017 4.5 4.5 4.5 4.5-2.015 4.5-4.5-2.017-4.5-4.5-4.5zm2.5 5h-2v2h-1v-2h-2v-1h2v-2h1v2h2v1zm-7.18 4h-12.82v-24h10.189c3.163 0 9.811 7.223 9.811 9.614v3.887c-.624-.261-1.297-.422-2-.476v-2.569c0-4.106-6-2.456-6-2.456s1.518-6-2.638-6h-7.362v20h9.501c.313.749.765 1.424 1.319 2z"/></svg>`,
  "upload"            : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor"><path d="M16 16h-3v5h-2v-5h-3l4-4 4 4zm3.479-5.908c-.212-3.951-3.473-7.092-7.479-7.092s-7.267 3.141-7.479 7.092c-2.57.463-4.521 2.706-4.521 5.408 0 3.037 2.463 5.5 5.5 5.5h3.5v-2h-3.5c-1.93 0-3.5-1.57-3.5-3.5 0-2.797 2.479-3.833 4.433-3.72-.167-4.218 2.208-6.78 5.567-6.78 3.453 0 5.891 2.797 5.567 6.78 1.745-.046 4.433.751 4.433 3.72 0 1.93-1.57 3.5-3.5 3.5h-3.5v2h3.5c3.037 0 5.5-2.463 5.5-5.5 0-2.702-1.951-4.945-4.521-5.408z"></path></svg>`,
  "save"              : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M13 3h2.996v5h-2.996v-5zm11 1v20h-24v-24h20l4 4zm-17 5h10v-7h-10v7zm15-4.171l-2.828-2.829h-.172v9h-14v-9h-3v20h20v-17.171z"/></svg>`,

  "search"            : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M23.809 21.646l-6.205-6.205c1.167-1.605 1.857-3.579 1.857-5.711 0-5.365-4.365-9.73-9.731-9.73-5.365 0-9.73 4.365-9.73 9.73 0 5.366 4.365 9.73 9.73 9.73 2.034 0 3.923-.627 5.487-1.698l6.238 6.238 2.354-2.354zm-20.955-11.916c0-3.792 3.085-6.877 6.877-6.877s6.877 3.085 6.877 6.877-3.085 6.877-6.877 6.877c-3.793 0-6.877-3.085-6.877-6.877z"/></svg>`,

  "grid"              : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M6 6h-6v-6h6v6zm9-6h-6v6h6v-6zm9 0h-6v6h6v-6zm-18 9h-6v6h6v-6zm9 0h-6v6h6v-6zm9 0h-6v6h6v-6zm-18 9h-6v6h6v-6zm9 0h-6v6h6v-6zm9 0h-6v6h6v-6z"/></svg>`,
  "detail"            : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M24 3h-16v-2h16v2zm0 3h-16v2h16v-2zm0 5h-16v2h16v-2zm0 5h-16v2h16v-2zm0 5h-16v2h16v-2zm-18-20h-6v6h6v-6zm0 8h-6v6h6v-6zm0 8h-6v6h6v-6z"/></svg>`,
  "list"              : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M2 23h-2v-2h2v2zm0-12h-2v2h2v-2zm0 5h-2v2h2v-2zm0-15h-2v2h2v-2zm2 0v2h20v-2h-20zm-2 5h-2v2h2v-2zm2 7h20v-2h-20v2zm0 10h20v-2h-20v2zm0-15h20v-2h-20v2zm0 10h20v-2h-20v2z"/></svg>`,
  "grid-image"        : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M11 11h-11v-11h11v11zm13 0h-11v-11h11v11zm-13 13h-11v-11h11v11zm13 0h-11v-11h11v11z"/></svg>`,

  "folderIcon"        : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M11 5c-1.629 0-2.305-1.058-4-3h-7v20h24v-17h-13z"/></svg>`,
  "fileIcon"          : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M15 2v5h5v15h-16v-20h11zm1-2h-14v24h20v-18l-6-6z"/></svg>`,
  "home"              : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M21 13v10h-6v-6h-6v6h-6v-10h-3l12-12 12 12h-3zm-1-5.907v-5.093h-3v2.093l3 3z"/></svg>`,

  "edit"              : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd" clip-rule="evenodd"><path fill="currentColor" d="M18.363 8.464l1.433 1.431-12.67 12.669-7.125 1.436 1.439-7.127 12.665-12.668 1.431 1.431-12.255 12.224-.726 3.584 3.584-.723 12.224-12.257zm-.056-8.464l-2.815 2.817 5.691 5.692 2.817-2.821-5.693-5.688zm-12.318 18.718l11.313-11.316-.705-.707-11.313 11.314.705.709z"/></svg>`,
  "cut"               : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M12.026 14.116c-3.475 1.673-7.504 3.619-8.484 4.09-1.848.889-3.542-1.445-3.542-1.445l8.761-4.226 3.265 1.581zm7.93 6.884c-.686 0-1.393-.154-2.064-.479-1.943-.941-2.953-3.001-2.498-4.854.26-1.057-.296-1.201-1.145-1.612l-14.189-6.866s1.7-2.329 3.546-1.436c1.134.549 5.689 2.747 9.614 4.651l.985-.474c.85-.409 1.406-.552 1.149-1.609-.451-1.855.564-3.913 2.51-4.848.669-.321 1.373-.473 2.054-.473 2.311 0 4.045 1.696 4.045 3.801 0 1.582-.986 3.156-2.613 3.973-1.625.816-2.765.18-4.38.965l-.504.245.552.27c1.613.789 2.754.156 4.377.976 1.624.819 2.605 2.392 2.605 3.97 0 2.108-1.739 3.8-4.044 3.8zm-2.555-12.815c.489 1.022 1.876 1.378 3.092.793 1.217-.584 1.809-1.893 1.321-2.916-.489-1.022-1.876-1.379-3.093-.794s-1.808 1.894-1.32 2.917zm-3.643 3.625c0-.414-.335-.75-.75-.75-.414 0-.75.336-.75.75s.336.75.75.75.75-.336.75-.75zm6.777 3.213c-1.215-.588-2.604-.236-3.095.786-.491 1.022.098 2.332 1.313 2.919 1.215.588 2.603.235 3.094-.787.492-1.021-.097-2.33-1.312-2.918z"/></svg>`,
  "copy"              : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M18 6v-6h-18v18h6v6h18v-18h-6zm-12 10h-4v-14h14v4h-10v10zm16 6h-14v-14h14v14zm-3-8h-3v-3h-2v3h-3v2h3v3h2v-3h3v-2z"/></svg>`,
  "paste"             : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M13.508 11.504l.93-2.494 2.998 6.268-6.31 2.779.894-2.478s-8.271-4.205-7.924-11.58c2.716 5.939 9.412 7.505 9.412 7.505zm7.492-9.504v-2h-21v21h2v-19h19zm-14.633 2c.441.757.958 1.422 1.521 2h14.112v16h-16v-8.548c-.713-.752-1.4-1.615-2-2.576v13.124h20v-20h-17.633z"/></svg>`,
  "trash"             : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M9 19c0 .552-.448 1-1 1s-1-.448-1-1v-10c0-.552.448-1 1-1s1 .448 1 1v10zm4 0c0 .552-.448 1-1 1s-1-.448-1-1v-10c0-.552.448-1 1-1s1 .448 1 1v10zm4 0c0 .552-.448 1-1 1s-1-.448-1-1v-10c0-.552.448-1 1-1s1 .448 1 1v10zm5-17v2h-20v-2h5.711c.9 0 1.631-1.099 1.631-2h5.315c0 .901.73 2 1.631 2h5.712zm-3 4v16h-14v-16h-2v18h18v-18h-2z"/></svg>`,
  "rename"            : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M13 21c0 .552.447 1 1 1h2v2h-8v-2h2.007c.552 0 1-.448 1-1v-18c0-.552-.448-1-1-1h-2.007v-2h8v2h-2c-.553 0-1 .448-1 1v18z"/></svg>`,
  "zip"               : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M14.998 2h-5.996v-2h5.996v2zm0 2h-5.996v2h5.996v-2zm0 4h-5.996v2h5.996v-2zm-1.54 6l1.45 5.484c.469 1.88-1.088 2.516-2.908 2.516-1.81 0-3.376-.64-2.916-2.489l1.458-5.511h2.916zm1.541-2h-5.998l-1.851 7c-.786 3.156 1.602 5 4.85 5 3.252 0 5.635-1.848 4.849-5l-1.85-7zm-2.999 7c-1.104 0-2 .447-2 1s.896 1 2 1 2-.447 2-1-.896-1-2-1z"/></svg>`,
  "unzip"             : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M17.005 2.73l-1.726-.999.996-1.731 1.725.999-.995 1.731zm-.87 1.669l-1.809-.678-.681 1.88 1.808.677.682-1.879zm-1.148 3.601h-1.987v2h1.987v-2zm-8.987-7.001l1.725-.999.996 1.731-1.726.999-.995-1.731zm2.547 5.28l1.808-.677-.681-1.88-1.809.677.682 1.88zm.466 3.721h1.987v-2h-1.987v2zm7.837 9l-1.852-7h-5.996l-1.852 7c-.786 3.156 1.602 5 4.85 5 3.252 0 5.635-1.848 4.85-5zm-7.848 1.125c0-2.627 5.992-2.688 5.992-.007 0 2.555-5.992 2.536-5.992.007z"/></svg>`,
  "hidden"            : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M15 12c0 1.654-1.346 3-3 3s-3-1.346-3-3 1.346-3 3-3 3 1.346 3 3zm9-.449s-4.252 7.449-11.985 7.449c-7.18 0-12.015-7.449-12.015-7.449s4.446-6.551 12.015-6.551c7.694 0 11.985 6.551 11.985 6.551zm-7 .449c0-2.761-2.238-5-5-5-2.761 0-5 2.239-5 5 0 2.762 2.239 5 5 5 2.762 0 5-2.238 5-5z"/></svg>`,
  "download"          : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M12 21l-8-9h6v-12h4v12h6l-8 9zm9-1v2h-18v-2h-2v4h22v-4h-2z"/></svg>`,
  "properties"        : `<svg width="1em" height="1em" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M12 9c.552 0 1 .449 1 1s-.448 1-1 1-1-.449-1-1 .448-1 1-1zm0-2c-1.657 0-3 1.343-3 3s1.343 3 3 3 3-1.343 3-3-1.343-3-3-3zm-9 4c-1.657 0-3 1.343-3 3s1.343 3 3 3 3-1.343 3-3-1.343-3-3-3zm18 0c-1.657 0-3 1.343-3 3s1.343 3 3 3 3-1.343 3-3-1.343-3-3-3zm-9-6c.343 0 .677.035 1 .101v-3.101c0-.552-.447-1-1-1s-1 .448-1 1v3.101c.323-.066.657-.101 1-.101zm9 4c.343 0 .677.035 1 .101v-7.101c0-.552-.447-1-1-1s-1 .448-1 1v7.101c.323-.066.657-.101 1-.101zm0 10c-.343 0-.677-.035-1-.101v3.101c0 .552.447 1 1 1s1-.448 1-1v-3.101c-.323.066-.657.101-1 .101zm-18-10c.343 0 .677.035 1 .101v-7.101c0-.552-.447-1-1-1s-1 .448-1 1v7.101c.323-.066.657-.101 1-.101zm9 6c-.343 0-.677-.035-1-.101v7.101c0 .552.447 1 1 1s1-.448 1-1v-7.101c-.323.066-.657.101-1 .101zm-9 4c-.343 0-.677-.035-1-.101v3.101c0 .552.447 1 1 1s1-.448 1-1v-3.101c-.323.066-.657.101-1 .101z"/></svg>`,
  "contrast"          : `<svg fill="currentColor" style="width:1.5em;height:1.5em" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 -960 960 960" width="24"><path d="M480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm40-83q119-15 199.5-104.5T800-480q0-123-80.5-212.5T520-797v634Z"></path></svg>`,
  
  "customFileIcon"    :function(fileName){
    let ext = fileName.split('.').pop().toLowerCase();
    let colors = {
      
      "txt":"#95a5a5",

      "html":"#ec6630",
      "js":"#ec6630",
      "css":"#ec6630",
      "xml":"#ec6630",

      "json":"#9777a8",
      "php":"#057efd",
      "png":"#659c35",
      "jpg":"#43a085",
      "jpeg":"#43a085",
      "svg":"#43a085",
      "psd":"#5889c4",
      "pdf":"#cc4b4c",
      "doc":"#0096e6",
      "docx":"#0096e6",
      "xls":"#4b915d",
      "xlsx":"#4b915d",
      "ppt":"#4b915d",
      "pptx":"#4b915d",

      "zip":"#556080",
      "rar":"#556080",
      "tar":"#556080",
      "gz":"#556080",


      "mp3":"#7d6599",
      "wav": "#7d6599",
      "ogg": "#7d6599",

      "gif": "#43a085",
      "bmp": "#43a085",
      
      "mp4":"#f44336",
      "avi":"#f44336",
    
      "mkv": "#f44336",
      "mov": "#f44336",
      "flv": "#f44336",
      "wmv": "#f44336",
      "mpg": "#f44336",
      "mpeg": "#f44336",
      "m4v": "#f44336",
      "m4a": "#f44336",
      
      "flac": "#f44336",
      "aac": "#f44336",
      "wma": "#f44336",
      "mp2": "#f44336",
      "m3u": "#f44336",
      "m3u8": "#f44336",
      "pls": "#f44336",
      "cue": "#f44336",
      "default": "#555"
    };
    let color=colors[ext]||colors["default"]
    ext = ext.toUpperCase();
    ext = ext.substr(0,5);
    /*
      Middle:  rect y=9, text y=15
      Down  :  rect y=13, text y=19
    */

    return `<svg style="width:1em;height:1em;" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
      <path fill="currentColor" d="M22 24h-20v-24h14l6 6v18zm-7-23h-12v22h18v-16h-6v-6zm1 5h4.586l-4.586-4.586v4.586z"/>
      <rect x="2" y="13" width="20" height="11" fill="${color}"></rect>
      <text fill="white" x="50%" y="19" font-size="7" font-family="monospace" font-weight="bold" dominant-baseline="middle" text-anchor="middle">${ext}</text>    
    </svg>`;
  },
};



(function(){
  

  /** Build HTML string to HTMLElement. It must return one element */
  function Build(html){
    let parser = new DOMParser();
    let doc = parser.parseFromString(html, 'text/html');
    return doc.querySelector('body').firstElementChild;
  }
  
  let ProgressBarCss = `
    web-editable--progress-bar{
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      border-radius: 13px;
      height: 28px;
      border: 1px solid var(--border-color);
      margin-left: 10px;
      margin-right: 10px;
    }
    web-editable--progress-bar--wrapper{
      position: absolute;
      left: 0;
      top: 0px;
      bottom: 0px;
      background-color: var(--border-color);
      background-image: linear-gradient(135deg, #0004, #FFF4);
    }
    web-editable--progress-bar[state=success]{
      --border-color:#4CAF50!important;
    }
    web-editable--progress-bar[state=error]{
      --border-color:#f44336!important;
    }
    
    web-editable--progress-bar[state=loading] web-editable--progress-bar--wrapper{
      animation: web-editable--progress-bar--wrapper-loading 2s linear infinite; 
    }
    
    @keyframes web-editable--progress-bar--wrapper-loading{
      0%{ width:0; left:0; }
      20%{ width:20%;left:0; }
      80%{ width:20%;left:80%; }
      100%{ width:0; left:100%; }
    }

    web-editable--progress-bar--text{
      position: absolute;
      left: 0;
      right: 0;
      border-radius: 8px;
      padding: 4px;
      text-align: center;
      opacity: .8;
      mix-blend-mode: luminosity;
      font-weight:bold;
    }

  `



  let ProgressBarStyle = document.createElement('style');
  ProgressBarStyle.innerHTML = ProgressBarCss;
  document.head.appendChild(ProgressBarStyle);



  /*
  * .show(text:string|null,percent:number | "loading" | "error" | "success")
  * .hide()
  */
  FileManager.ProgressBar = function(message="",borderColor="#48F"){ // var(--web-editable-primary)
    let element = Build(`
      <web-editable--progress-bar style="--border-color:${borderColor};">
        <web-editable--progress-bar--wrapper></web-editable--progress-bar--wrapper>
        <web-editable--progress-bar--text>${message}</web-editable--progress-bar--wrapper>
      </web-editable--progress-bar>
    `)
    let wrapper = element.querySelector('web-editable--progress-bar--wrapper');
    let text    = element.querySelector('web-editable--progress-bar--text')
    let lastTimeout=null;
    element.show = function(message,percent,timeout=0){
      if(percent == "loading"){
        element.setAttribute("state","loading")
        wrapper.style.display = "block";
        wrapper.style.width = "100%";
        text.innerText = message;
      }else if(percent == "error"){
        element.setAttribute("state","error")
        wrapper.style.display = "block";
        wrapper.style.width = "100%";
        text.innerText = message;
      }else if(percent == "success"){
        element.setAttribute("state","success")
        wrapper.style.display = "block";
        wrapper.style.width = "100%";
        text.innerText = message;
      }else{
        element.setAttribute("state","percent")
        wrapper.style.display = "block";
        wrapper.style.width = `${percent}%`;
        text.innerText = message;
      }
      element.style.display=null;
      if(lastTimeout) clearTimeout(lastTimeout)
      if(timeout){
        lastTimeout = setTimeout(()=>element.hide(),timeout)
      }
    }
    element.hide = function(){
      element.style.display = "none";
    }
    return element;
  }
})();




//@ Go Editor
function InitGoEditor(){
  require(['vs/editor/editor.main'], function () {
    monaco.editor.getEditors().map(editor=>editor.onDidBlurEditorWidget(() => {
      editor.tempValue = editor.getValue();
    }))
    function AllLines(){
      return monaco.editor.getEditors().map(e=>{
        if(e==fileManager.editor){
          return e.getValue()
        }
        return e._tempValue
      }).join("\n")
    }

    function detectStructFields(){
      let lines = AllLines().split("\n");
      let functions = [];
      lines.forEach((line) => {
        let match = line.match(/type\s+([A-Za-z_][A-Za-z0-9_]*)\s+struct\s*/);
        if (match) {
          functions.push(match[1]);
        }
      });
      return functions;
    }

    function detectGoFunction(text) {
      let lines = AllLines().split("\n");
      let functions = [];
      lines.forEach((line) => {
        let match = line.match(/func\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
        if (match) {
          functions.push(match[1]);
        }
      });
      return functions;
    }


    function detectAllGoFunctionParameters(text) {
      let lines = AllLines().split("\n");
      let functions = {};
      lines.forEach((line) => {
        let match = line.match(/func\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
        if (match) {
          
          functions[match[1]] = [];
          let param =  line.match( /func\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/ );
          if (param) {
            functions[match[1]] = [...param[2].split(",").map(e=>e.trim().split(/\s+/).join(":") )];
          }
        }
      });
      return functions;
    }


    function detectGoCurrentFunctionParameters(text, index) {
      let lines = text.split("\n");
      let parameters = [];
      let functionFound = false;

      for ( let i = index; i >= 0; i-- ) {
        let line = lines[i];
        let tabIndent = line.match(/^\t*/)[0].length;
        let spaceIndent = line.match(/^ */)[0].length;
        let indent = tabIndent + spaceIndent/2;
        

        let match =  line.match( /func\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/ );
        if (match) {
          parameters.push(...match[2].split(",").map(e=>e.trim().split(" ")[0] ));
          break
        }

        if( indent==0 && line.trim()!="" ) break;
        

      }
      console.log(parameters);
      parameters = [...new Set(parameters)];
      return parameters;
    }

    function detectPythonVariables(text) {
      let lines = text.split("\n");
      let variables = [];
      lines.forEach((line) => {
        let match = line.match(/([a-zA-Z0-9_]*)\s*\:\=/);
        if (match) {
          variables.push(match[1]);
        }
        match = line.match(/var ([a-zA-Z0-9_]*)\s*/);
        if (match) {
          variables.push(match[1]);
        }
      });
      // unique variables
      variables = [...new Set(variables)];
      return variables;
    }




    function createDependencyProposals(range, text) {

      let staticFunctions = []

      let structFields = detectStructFields()
      let functions = detectGoFunction(text)
      let variables = detectPythonVariables(text)
      let parameters = detectGoCurrentFunctionParameters(text,range.startLineNumber-1)

      functions = functions.map(e => ({
        label: e,
        insertText: e , // +"()",
        range: range,
        kind: monaco.languages.CompletionItemKind.Function,
        sortText : "3",
        //detail:"Standart giriÃ…Å¸ ÃƒÂ§Ã„Â±kÃ„Â±Ã…Å¸ fonksiyonlarÃ„Â±",
        //unit:"byte"
      }))

      variables = variables.map(e => ({
        label: e,
        insertText: e,
        range: range,
        kind: monaco.languages.CompletionItemKind.Variable,
        sortText : "2",
        //detail:"Standart giriÃ…Å¸ ÃƒÂ§Ã„Â±kÃ„Â±Ã…Å¸ fonksiyonlarÃ„Â±",
        //unit:"byte"
      }))
      


      parameters = parameters.map(e => ({
        label: e,
        insertText: e,
        range: range,
        kind: monaco.languages.CompletionItemKind.Variable,
        sortText : "1",
        //detail:"Standart giriÃ…Å¸ ÃƒÂ§Ã„Â±kÃ„Â±Ã…Å¸ fonksiyonlarÃ„Â±",
        //unit:"byte"
      }))



      structFields = structFields.map((e) => ({
        label: e,
        insertText: e,
        range: range,
        kind: monaco.languages.CompletionItemKind.Field,
        sortText: "4",
      }));


      let keywords = [
        "int","string","double",
        "if","else","for","return","func","var","const","struct","interface",
        "switch","case","defer","go","map","chan","package","import"] //,"import","from","as","class","try","except","finally","with","assert","global","nonlocal","lambda","del","yield","in","is","not","and","or","as","True","False","None"]
      keywords = keywords.map(e=>({
        label:e,
        insertText:e,
        range:range,
        kind: monaco.languages.CompletionItemKind.Keyword,
        documentaion:"Standart anahtar kelimeler",
        sortText:"9"
        //detail:"Standart giriÃ…Å¸ ÃƒÂ§Ã„Â±kÃ„Â±Ã…Å¸ fonksiyonlarÃ„Â±",
        //unit:"byte"
      }))




      return [...functions, ...variables, ...parameters,...structFields,...keywords]

    }


      

    // 1ï¸âƒ£ Detect all structs and their fields
    function detectGoStructs(text) {
      const lines = AllLines().split("\n");
      const structs = {};
      let currentStruct = null;

      for (let line of lines) {
        let structMatch = line.match(/type\s+([A-Za-z_][A-Za-z0-9_]*)\s+struct\s*{/);
        if (structMatch) {
          currentStruct = structMatch[1];
          structs[currentStruct] = [];
          continue;
        }

        if (currentStruct) {
          let fieldMatch = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s+[A-Za-z0-9_\[\]*]+/);
          if (fieldMatch) structs[currentStruct].push(fieldMatch[1]);
          if (line.includes("}")) currentStruct = null;
        }
      }

      return structs; // { StructName: [field1, field2, ...] }
    }

    // 2ï¸âƒ£ Detect variables and their types
    function detectGoVariableTypes(text) {
      const lines = text.split("\n");
      const variableTypes = {};

      lines.forEach(line => {
        // var x Type
        let varMatch = line.match(/var\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+\**([A-Za-z_][A-Za-z0-9_]*)/);
        if (varMatch) {
          variableTypes[varMatch[1]] = varMatch[2];
          return;
        }

        // short declaration: x := Type{}
        let shortMatch = line.match(/([a-zA-Z_][a-zA-Z0-9_]*)\s*:=\s*([A-Za-z_][A-Za-z0-9_]*)\s*{}/);
        if (shortMatch) {
          variableTypes[shortMatch[1]] = shortMatch[2];
          return;
        }

        let shortMatchFn = line.match(/([a-zA-Z_][a-zA-Z0-9_]*)\s*:=\s*([A-Za-z_][A-Za-z0-9_]*)/);
        if (shortMatchFn) {
          if(shortMatchFn[2].startsWith("Model_")) shortMatchFn[2] = shortMatchFn[2].replace("Model_","Struct_Model_")
          if(shortMatchFn[2].startsWith("Func_")) shortMatchFn[2] = shortMatchFn[2].replace("Func_","Struct_Model_")
          if(shortMatchFn[2].startsWith("Get_")) shortMatchFn[2] = shortMatchFn[2].replace("Get_","Struct_Get_")
          variableTypes[shortMatchFn[1]] = shortMatchFn[2];
          return;
        }
      });

      return variableTypes; // { user: "User", u: "User" }
    }

    // 3ï¸âƒ£ Get fields for a specific object
    function detectStructFieldsForObject(text, objectName) {
      const structs = detectGoStructs(text);
      const variableTypes = detectGoVariableTypes(text);

      const structName = variableTypes[objectName];
      if (structName && structs[structName]) {
        return structs[structName].map(field => ({
          label: field,
          insertText: field,
          kind: monaco.languages.CompletionItemKind.Field,
          sortText: "4"
        }));
      }

      return [];
    }



    monaco.languages.registerCompletionItemProvider('go', {
      triggerCharacters: ['.'],
      provideCompletionItems: function (model, position) {


        const lineContent = model.getLineContent(position.lineNumber);
        const objectMatch = lineContent.slice(0, position.column - 1).match(/([a-zA-Z_][a-zA-Z0-9_]*)\.[a-zA-Z0-9_]*$/);

        if (objectMatch) {
          const objectName = objectMatch[1];
          const suggestions = detectStructFieldsForObject(model.getValue(), objectName);
          return { suggestions };
        }
        
        var word = model.getWordUntilPosition(position);
        var range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };
        return {
          suggestions: createDependencyProposals(range, model.getValue())
        };
      },
    })



    monaco.languages.registerSignatureHelpProvider('go', {
      signatureHelpTriggerCharacters: ['(', ','],
      provideSignatureHelp: function (model, position) {
        const word = model.getWordUntilPosition(position);

        const lineContent = model.getLineContent(position.lineNumber);
        
        const textBeforeCursor = lineContent.substring(0, position.column - 1);
        const commaCount = (textBeforeCursor.match(/,/g) || []).length;

        const fnParameters = detectAllGoFunctionParameters(AllLines());
        //console.log(fnParameters)
        console.log(lineContent)
        for(let fn in fnParameters){
          let params = fnParameters[fn]
          console.log(lineContent)
          let founded = lineContent.split(/\W/).includes(fn)
          if (founded) {
            return {
              value: {
                signatures: [
                  {
                    documentation: fn + '('+params.map(e=>e.split(":")[0]).join(", ")+')',
                    label: params.map(e=>e.split(":").join(": ")).join(", "),
                    parameters:  params.map(e=>{
                      return {
                        label: e.split(":").join(": "),
                        documentation: e.split(":").join(": "),
                      }
                    }),
                  }
                ],
                activeSignature: 0,
                activeParameter: commaCount
              },
              dispose: () => {}
            };
          }
        }


        return { value: { signatures: [], activeSignature: 0, activeParameter: 0 }, dispose: () => {} };
      }
    });
  });
}

