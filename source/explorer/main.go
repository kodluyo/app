package main

import (
	"archive/zip"
	"embed"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"image"
	"image/gif"
	"image/jpeg"
	"image/png"
	"io"
	"log"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	maxRequestSize  = 64 << 20
	maxFileSize     = 32 << 20
	maxReadSize     = 32 << 20
	maxArchiveSize  = 512 << 20
	maxArchiveFiles = 10000
)

type server struct {
	root       string
	mountPath  string
	readOnly   bool
	extensions map[string]bool
	user       string
	password   string
	showFolder bool
}

//go:embed public/index.html public/script.js public/style.css
var publicFiles embed.FS

type apiResponse struct {
	Status string      `json:"status"`
	Data   interface{} `json:"data"`
}

type fileItem struct {
	Name      string      `json:"name"`
	Size      interface{} `json:"size"`
	Time      int64       `json:"time"`
	Inode     string      `json:"inode"`
	Thumbnail string      `json:"thumbnail,omitempty"`
}

func main() {
	port := argument("port", "none")
	root := argument("root", "/")
	path := argument("path", "/explorer/")

	if port == "none" {
		log.Println("port=0.0.0.0:80 or port=/tmp/socket gibi bir adresi belirtin")		log.Fatalf("[X] Missing port argument")
		log.Fatalf("[X] Missing port argument")
	}	

	path, err := normalizeMountPath(path)
	if err != nil {
		log.Fatalf("[X] Invalid FILE_MANAGER_PATH: %v", err)
	}
	if root == "" {
		root, err = os.Getwd()
		if err != nil {
			log.Fatalf("[X] Cannot get working directory: %v", err)
		}
	}

	root, err = filepath.Abs(root)
	if err != nil {
		log.Fatalf("[X] Invalid file root: %v", err)
	}

	root, err = filepath.EvalSymlinks(root)
	if err != nil {
		log.Fatalf("[X] Cannot resolve file root: %v", err)
	}

	info, err := os.Stat(root)
	if err != nil || !info.IsDir() {
		log.Fatalf("[X] File root must be an accessible directory: %s", root)
	}

	s := &server{
		root:       root,
		mountPath:  path,
		readOnly:   strings.EqualFold(os.Getenv("FILE_MANAGER_READ_ONLY"), "true"),
		extensions: parseExtensions(os.Getenv("FILE_MANAGER_EXTENSIONS")),
		showFolder: strings.EqualFold(os.Getenv("FILE_MANAGER_SHOW_FOLDER_SIZE"), "true"),
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/", s.route)

	httpServer := &http.Server{
		Handler:           mux,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       2 * time.Minute,
		WriteTimeout:      2 * time.Minute,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}

	listener, err := listenAny(port)
	if err != nil {
		log.Fatalf("[X] Sunucu başlatılamadı (%s): %v", port, err)
	}

	log.Printf("[+] Sunucu başlatıldı: %s", listener.Addr().String())
	if err := httpServer.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("[X] Sunucu hatası: %v", err)
	}
}

// 0.0.0.0:80 veya /tmp/socket gibi adresleri dinler
func listenAny(addr string) (net.Listener, error) {
	if strings.Contains(addr, "/") {
		// Eski socket dosyası varsa temizle
		if err := os.Remove(addr); err != nil && !errors.Is(err, os.ErrNotExist) {
			return nil, err
		}

		ln, err := net.Listen("unix", addr)
		if err != nil {
			return nil, err
		}

		if err := os.Chmod(addr, 0660); err != nil {
			_ = ln.Close()
			return nil, err
		}

		return ln, nil
	}

	return net.Listen("tcp", addr)
}

func normalizeMountPath(value string) (string, error) {
	value = strings.TrimRight(value, "/")
	if value == "" || !strings.HasPrefix(value, "/") || strings.ContainsAny(value, "\\?#\x00") {
		return "", errors.New("must be an absolute URL path such as /editor/")
	}
	for _, part := range strings.Split(strings.TrimPrefix(value, "/"), "/") {
		if part == "" || part == "." || part == ".." {
			return "", errors.New("must not contain empty, . or .. path segments")
		}
	}
	return value, nil
}

func (s *server) route(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == s.mountPath {
		s.handle(w, r)
		return
	}

	rootRoute := s.mountPath + "/root"
	if r.URL.Path == rootRoute || strings.HasPrefix(r.URL.Path, rootRoute+"/") {
		s.serveUI(w, r, rootRoute)
		return
	}

	if r.URL.Path == s.mountPath+"/script.js" {
		s.serveAsset(w, r, "public/script.js", "text/javascript; charset=utf-8")
		return
	}
	if r.URL.Path == s.mountPath+"/style.css" {
		s.serveAsset(w, r, "public/style.css", "text/css; charset=utf-8")
		return
	}
	http.NotFound(w, r)
}

func (s *server) serveUI(w http.ResponseWriter, r *http.Request, rootRoute string) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	virtual := strings.TrimPrefix(r.URL.Path, rootRoute)
	target, err := s.resolve(virtual, false)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	virtual = s.virtualPath(target)

	content, err := publicFiles.ReadFile("public/index.html")
	if err != nil {
		http.Error(w, "Explorer page unavailable", http.StatusInternalServerError)
		return
	}
	apiPath, err := json.Marshal(s.mountPath)
	if err != nil {
		http.Error(w, "Explorer page unavailable", http.StatusInternalServerError)
		return
	}
	initialPath, err := json.Marshal(virtual)
	if err != nil {
		http.Error(w, "Explorer page unavailable", http.StatusInternalServerError)
		return
	}
	page := strings.ReplaceAll(string(content), `"__API_PATH__"`, string(apiPath))
	page = strings.ReplaceAll(page, `"__INITIAL_PATH__"`, string(initialPath))
	page = strings.ReplaceAll(page, "__SCRIPT_URL__", html.EscapeString(s.mountPath+"/script.js"))
	page = strings.ReplaceAll(page, "__STYLE_URL__", html.EscapeString(s.mountPath+"/style.css"))

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	if r.Method == http.MethodGet {
		if _, err := io.WriteString(w, page); err != nil {
			log.Printf("Explorer page response failed: %v", err)
		}
	}
}

func (s *server) serveAsset(w http.ResponseWriter, r *http.Request, name, contentType string) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	content, err := publicFiles.ReadFile(name)
	if err != nil {
		http.Error(w, "Explorer asset unavailable", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", contentType)
	w.WriteHeader(http.StatusOK)
	if r.Method == http.MethodGet {
		if _, err := w.Write(content); err != nil {
			log.Printf("Explorer asset response failed: %v", err)
		}
	}
}

func (s *server) handle(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "same-origin")
	w.Header().Set("X-Frame-Options", "DENY")
	log.Printf("%s %s %s", r.Method, r.RemoteAddr, r.URL.Path)

	if r.Method == http.MethodPost && !sameOrigin(r) {
		http.Error(w, "Cross-origin request rejected", http.StatusForbidden)
		return
	}

	if r.Method == http.MethodGet || r.Method == http.MethodHead {
		if r.URL.Query().Get("action") == "command" {
			s.handleCommand(w, r, r.URL.Query())
			return
		}
		http.NotFound(w, r)
		return
	}
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "GET, HEAD, POST")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxRequestSize)
	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/form-data") {
		if err := r.ParseMultipartForm(8 << 20); err != nil {
			writeError(w, http.StatusBadRequest, "Invalid multipart request")
			return
		}
		if r.MultipartForm != nil {
			defer r.MultipartForm.RemoveAll()
		}
	} else if err := r.ParseForm(); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid request form")
		return
	}
	if r.Form.Get("action") != "command" {
		writeError(w, http.StatusBadRequest, "Unknown action")
		return
	}
	s.handleCommand(w, r, r.Form)
}

func (s *server) handleCommand(w http.ResponseWriter, r *http.Request, values url.Values) {
	command := values.Get("command")
	params, err := decodeParameters(values.Get("parameters"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid parameters")
		return
	}
	get := r.Method == http.MethodGet || r.Method == http.MethodHead
	needsPost := map[string]bool{
		"mkdir": true, "touch": true, "convert": true, "rm": true, "mv": true,
		"mv-f": true, "zip": true, "unzip": true, "cp": true, "cp-f": true,
		"upload": true, "save": true,
	}
	if needsPost[command] && get {
		writeError(w, http.StatusMethodNotAllowed, "POST required")
		return
	}
	if needsPost[command] && s.readOnly {
		writeError(w, http.StatusForbidden, "File manager is read-only")
		return
	}
	if err := s.execute(w, r, command, params, values); err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, os.ErrNotExist) {
			status = http.StatusNotFound
		} else if errors.Is(err, os.ErrPermission) {
			status = http.StatusForbidden
		} else if errors.Is(err, errConflict) {
			status = http.StatusConflict
		} else if errors.Is(err, errUnsupported) {
			status = http.StatusNotImplemented
		}
		writeError(w, status, err.Error())
	}
}

var (
	errConflict    = errors.New("already exists")
	errUnsupported = errors.New("unsupported operation")
)

func (s *server) execute(w http.ResponseWriter, r *http.Request, command string, params []string, values url.Values) error {
	param := func(i int) (string, error) {
		if i >= len(params) {
			return "", errors.New("missing command parameter")
		}
		return params[i], nil
	}
	resolve := func(i int, missing bool) (string, error) {
		p, err := param(i)
		if err != nil {
			return "", err
		}
		return s.resolve(p, missing)
	}
	success := func(data interface{}) {
		writeJSON(w, http.StatusOK, apiResponse{Status: "success", Data: data})
	}

	switch command {
	case "dir":
		dir, err := resolve(0, false)
		if err != nil {
			return err
		}
		list, err := s.listDirectory(dir)
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(s.root, dir)
		virtual := "/" + filepath.ToSlash(rel)
		if rel == "." {
			virtual = "/"
		}
		info, err := os.Stat(dir)
		if err != nil {
			return err
		}
		success(map[string]interface{}{
			"path":  strings.TrimSuffix(virtual, "/") + "/",
			"inode": inodeValue(info),
			"list":  list,
		})
	case "tree":
		dir, err := resolve(0, false)
		if err != nil {
			return err
		}
		files, err := s.treeFiles(dir)
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(s.root, dir)
		virtual := "/" + filepath.ToSlash(rel)
		if rel == "." {
			virtual = "/"
		}
		info, err := os.Stat(dir)
		if err != nil {
			return err
		}
		success(map[string]interface{}{"path": strings.TrimSuffix(virtual, "/") + "/", "inode": inodeValue(info), "list": files})
	case "mkdir":
		dir, err := resolve(0, true)
		if err != nil {
			return err
		}
		if err = os.MkdirAll(dir, 0755); err != nil {
			return err
		}
		success(dir)
	case "touch":
		file, err := resolve(0, true)
		if err != nil {
			return err
		}
		if !s.allowed(file) {
			return errors.New("file extension is not allowed")
		}
		f, err := os.OpenFile(file, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
		if err != nil {
			return err
		}
		if err = f.Close(); err != nil {
			return err
		}
		success(int64(0))
	case "convert":
		source, err := resolve(0, false)
		if err != nil {
			return err
		}
		format, err := param(1)
		if err != nil {
			return err
		}
		target := source + "." + strings.TrimPrefix(strings.ToLower(format), ".")
		target, err = s.resolveRelative(target, true)
		if err != nil {
			return err
		}
		if err = s.convertImage(source, target, format); err != nil {
			return err
		}
		success(target)
	case "rm":
		force := values.Get("force") == "1"
		removed := 0
		for _, raw := range params {
			target, err := s.resolve(raw, false)
			if err != nil {
				return err
			}
			if target == s.root {
				return errors.New("cannot remove root folder")
			}
			if err = s.removeOrTrash(target, force); err != nil {
				return err
			}
			removed++
		}
		success(map[string]int{"removedCount": removed})
	case "mv", "mv-f":
		source, err := resolve(0, false)
		if err != nil {
			return err
		}
		target, err := resolve(1, true)
		if err != nil {
			return err
		}
		if !s.allowed(target) {
			return errors.New("file extension is not allowed")
		}
		if err = s.move(source, target, command == "mv-f"); err != nil {
			return err
		}
		success("File moved")
	case "cp", "cp-f":
		source, err := resolve(0, false)
		if err != nil {
			return err
		}
		target, err := resolve(1, true)
		if err != nil {
			return err
		}
		if !s.allowed(target) {
			return errors.New("file extension is not allowed")
		}
		if err = s.copy(source, target, command == "cp-f"); err != nil {
			return err
		}
		success("File(s) Copied")
	case "zip":
		if len(params) < 2 {
			return errors.New("zip requires sources and a target")
		}
		sources := make([]string, 0, len(params)-1)
		for _, raw := range params[:len(params)-1] {
			source, err := s.resolve(raw, false)
			if err != nil {
				return err
			}
			sources = append(sources, source)
		}
		target, err := s.resolve(params[len(params)-1], true)
		if err != nil {
			return err
		}
		target, err = uniquePath(target)
		if err != nil {
			return err
		}
		if err = s.zipFiles(sources, target); err != nil {
			return err
		}
		success(s.virtualPath(target))
	case "unzip":
		source, err := resolve(0, false)
		if err != nil {
			return err
		}
		target, err := resolve(1, true)
		if err != nil {
			return err
		}
		target, err = uniquePath(target)
		if err != nil {
			return err
		}
		if err = s.unzipFile(source, target); err != nil {
			return err
		}
		success("File unzipped")
	case "upload":
		target, err := resolve(0, false)
		if err != nil {
			return err
		}
		if !isDirectory(target) {
			return errors.New("upload target is not a directory")
		}
		files, err := s.upload(r, target, values.Get("replace") == "true")
		if err != nil {
			return err
		}
		success(files)
	case "image", "download":
		file, err := resolve(0, false)
		if err != nil {
			return err
		}
		info, err := os.Stat(file)
		if err != nil || !info.Mode().IsRegular() {
			return errors.New("file not found")
		}
		contentType := mime.TypeByExtension(filepath.Ext(file))
		if contentType == "" {
			contentType = "application/octet-stream"
		}
		if command == "image" {
			if !strings.HasPrefix(contentType, "image/") {
				return errors.New("not an image")
			}
			w.Header().Set("Content-Disposition", "inline")
		} else {
			w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename*=UTF-8''%s", url.PathEscape(filepath.Base(file))))
		}
		w.Header().Set("Content-Type", contentType)
		http.ServeFile(w, r, file)
	case "cat":
		file, err := resolve(0, false)
		if err != nil {
			return err
		}
		info, err := os.Stat(file)
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() || info.Size() > maxReadSize {
			return errors.New("file is not a regular file or is too large to edit")
		}
		content, err := os.ReadFile(file)
		if err != nil {
			return err
		}
		success(map[string]string{"path": file, "content": string(content)})
	case "save":
		file, err := resolve(0, true)
		if err != nil {
			return err
		}
		if !s.allowed(file) {
			return errors.New("file extension is not allowed")
		}
		content, err := base64.StdEncoding.DecodeString(strings.ReplaceAll(values.Get("content"), " ", "+"))
		if err != nil {
			return errors.New("invalid file content encoding")
		}
		content = []byte(strings.ReplaceAll(string(content), "\r\n", "\n"))
		if len(content) > maxReadSize {
			return errors.New("file is too large")
		}
		if err = os.WriteFile(file, content, 0644); err != nil {
			return err
		}
		success("File Saved")
	case "properties":
		file, err := resolve(0, false)
		if err != nil {
			return err
		}
		size, err := s.pathSize(file)
		if err != nil {
			return err
		}
		success(formatSize(size))
	default:
		return errors.New("unknown command")
	}
	return nil
}

func (s *server) resolve(virtual string, allowMissing bool) (string, error) {
	return s.resolveRelative(virtual, allowMissing)
}

func (s *server) resolveRelative(virtual string, allowMissing bool) (string, error) {
	if strings.ContainsRune(virtual, 0) {
		return "", errors.New("invalid path")
	}
	virtual = strings.ReplaceAll(virtual, "\\", "/")

	virtual = "/" + strings.TrimLeft(virtual, "/")
	parts := strings.Split(strings.Trim(virtual, "/"), "/")
	clean := make([]string, 0, len(parts))
	for _, part := range parts {
		if part == "" || part == "." {
			continue
		}
		if part == ".." || strings.Contains(part, ":") {
			return "", errors.New("path traversal is not allowed")
		}
		clean = append(clean, part)
	}
	current := s.root
	for i, part := range clean {
		current = filepath.Join(current, filepath.FromSlash(part))
		rel, err := filepath.Rel(s.root, current)
		if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
			return "", errors.New("path is outside the file root")
		}
		info, err := os.Lstat(current)
		if errors.Is(err, os.ErrNotExist) {
			if allowMissing {
				continue
			}
			return "", err
		}
		if err != nil {
			return "", err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return "", errors.New("symbolic links are not allowed")
		}
		if i < len(clean)-1 && !info.IsDir() {
			return "", errors.New("path component is not a directory")
		}
	}
	return current, nil
}

func (s *server) virtualPath(full string) string {
	rel, err := filepath.Rel(s.root, full)
	if err != nil || rel == "." {
		return "/"
	}
	return "/" + filepath.ToSlash(rel)
}

func (s *server) allowed(file string) bool {
	if len(s.extensions) == 0 {
		return true
	}
	return s.extensions[strings.ToLower(filepath.Ext(file))]
}

func (s *server) listDirectory(dir string) (map[string]interface{}, error) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	folders := make([]fileItem, 0)
	files := make([]fileItem, 0)
	for _, entry := range entries {
		info, err := os.Lstat(filepath.Join(dir, entry.Name()))
		if err != nil || info.Mode()&os.ModeSymlink != 0 {
			continue
		}
		item := fileItem{
			Name:  entry.Name(),
			Time:  info.ModTime().UnixMilli(),
			Inode: inodeValue(info),
		}
		if info.IsDir() {
			item.Size = ""
			if s.showFolder {
				item.Size, err = s.pathSize(filepath.Join(dir, entry.Name()))
				if err != nil {
					return nil, err
				}
			}
			folders = append(folders, item)
		} else if info.Mode().IsRegular() {
			item.Size = info.Size()
			ext := strings.ToLower(filepath.Ext(entry.Name()))
			if ext == ".jpg" || ext == ".jpeg" || ext == ".png" || ext == ".gif" || ext == ".webp" {
				item.Thumbnail = entry.Name()
			} else if ext == ".svg" && info.Size() < 5000 {
				item.Thumbnail = entry.Name()
			}
			files = append(files, item)
		}
	}
	return map[string]interface{}{"folders": folders, "files": files}, nil
}

func (s *server) treeFiles(root string) ([]string, error) {
	files := make([]string, 0)
	err := filepath.WalkDir(root, func(file string, entry os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.Type()&os.ModeSymlink != 0 {
			if entry.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		if !entry.IsDir() {
			rel, err := filepath.Rel(root, file)
			if err != nil {
				return err
			}
			files = append(files, filepath.ToSlash(rel))
			if len(files) > 100000 {
				return errors.New("directory contains too many files")
			}
		}
		return nil
	})
	return files, err
}

func (s *server) pathSize(file string) (int64, error) {
	var total int64
	err := filepath.WalkDir(file, func(p string, entry os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.Type()&os.ModeSymlink != 0 {
			return nil
		}
		if !entry.IsDir() {
			info, err := entry.Info()
			if err != nil {
				return err
			}
			total += info.Size()
		}
		return nil
	})
	return total, err
}

func (s *server) removeOrTrash(target string, force bool) error {
	rel, _ := filepath.Rel(s.root, target)
	insideTrash := strings.HasPrefix(filepath.ToSlash(rel), ".trash/")
	if force || insideTrash {
		return os.RemoveAll(target)
	}
	trash, err := s.resolve(".trash", true)
	if err != nil {
		return err
	}
	if err = os.MkdirAll(trash, 0700); err != nil {
		return err
	}
	dest, err := uniquePath(filepath.Join(trash, filepath.Base(target)))
	if err != nil {
		return err
	}
	return os.Rename(target, dest)
}

func (s *server) move(source, target string, overwrite bool) error {
	if source == target {
		return errors.New("source and target are identical")
	}
	if _, err := os.Lstat(target); err == nil {
		if !overwrite {
			return errConflict
		}
		if err = os.RemoveAll(target); err != nil {
			return err
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return os.Rename(source, target)
}

func (s *server) copy(source, target string, overwrite bool) error {
	if source == target {
		return errors.New("source and target are identical")
	}
	if info, err := os.Stat(source); err != nil {
		return err
	} else if info.IsDir() {
		rel, err := filepath.Rel(source, target)
		if err != nil || (rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))) {
			return errors.New("cannot copy a folder into itself")
		}
	}
	if _, err := os.Lstat(target); err == nil {
		if !overwrite {
			return errConflict
		}
		if err = os.RemoveAll(target); err != nil {
			return err
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return copyPath(source, target)
}

func copyPath(source, target string) error {
	info, err := os.Lstat(source)
	if err != nil {
		return err
	}
	if info.Mode()&os.ModeSymlink != 0 {
		return errors.New("symbolic links are not allowed")
	}
	if info.IsDir() {
		if err = os.Mkdir(target, info.Mode().Perm()); err != nil {
			return err
		}
		entries, err := os.ReadDir(source)
		if err != nil {
			return err
		}
		for _, entry := range entries {
			if err = copyPath(filepath.Join(source, entry.Name()), filepath.Join(target, entry.Name())); err != nil {
				return err
			}
		}
		return nil
	}
	if !info.Mode().IsRegular() {
		return errors.New("unsupported file type")
	}
	in, err := os.Open(source)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_WRONLY, info.Mode().Perm())
	if err != nil {
		return err
	}
	_, copyErr := io.Copy(out, in)
	closeErr := out.Close()
	if copyErr != nil {
		return copyErr
	}
	return closeErr
}

func (s *server) zipFiles(sources []string, target string) error {
	temp, err := os.CreateTemp(filepath.Dir(target), ".zip-*.tmp")
	if err != nil {
		return err
	}
	tempPath := temp.Name()
	defer os.Remove(tempPath)
	writer := zip.NewWriter(temp)
	for _, source := range sources {
		err = filepath.WalkDir(source, func(file string, entry os.DirEntry, walkErr error) error {
			if walkErr != nil {
				return walkErr
			}
			if filepath.Clean(file) == filepath.Clean(tempPath) {
				return nil
			}
			if entry.Type()&os.ModeSymlink != 0 {
				return errors.New("symbolic links cannot be archived")
			}
			rel, err := filepath.Rel(filepath.Dir(source), file)
			if err != nil {
				return err
			}
			name := filepath.ToSlash(rel)
			if entry.IsDir() {
				name = strings.TrimSuffix(name, "/") + "/"
			}
			info, err := entry.Info()
			if err != nil {
				return err
			}
			header, err := zip.FileInfoHeader(info)
			if err != nil {
				return err
			}
			header.Name = name
			if entry.IsDir() {
				header.Name = strings.TrimSuffix(name, "/") + "/"
			}
			out, err := writer.CreateHeader(header)
			if err != nil || entry.IsDir() {
				return err
			}
			in, err := os.Open(file)
			if err != nil {
				return err
			}
			_, copyErr := io.Copy(out, in)
			closeErr := in.Close()
			if copyErr != nil {
				return copyErr
			}
			return closeErr
		})
		if err != nil {
			_ = writer.Close()
			_ = temp.Close()
			return err
		}
	}
	if err = writer.Close(); err != nil {
		_ = temp.Close()
		return err
	}
	if err = temp.Close(); err != nil {
		return err
	}
	return os.Rename(tempPath, target)
}

func (s *server) unzipFile(source, target string) error {
	reader, err := zip.OpenReader(source)
	if err != nil {
		return err
	}
	defer reader.Close()
	if len(reader.File) > maxArchiveFiles {
		return errors.New("archive contains too many files")
	}
	temp, err := os.MkdirTemp(filepath.Dir(target), ".unzip-*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(temp)
	var total int64
	for _, entry := range reader.File {
		name := strings.ReplaceAll(entry.Name, "\\", "/")
		if strings.HasPrefix(name, "/") || strings.Contains(name, ":") {
			return errors.New("archive contains an absolute path")
		}
		for _, component := range strings.Split(name, "/") {
			if component == ".." {
				return errors.New("archive path traversal rejected")
			}
		}
		mode := entry.Mode()
		if mode&os.ModeSymlink != 0 || (!mode.IsRegular() && !mode.IsDir()) {
			return errors.New("archive contains an unsupported file type")
		}
		total += int64(entry.UncompressedSize64)
		if total > maxArchiveSize {
			return errors.New("archive expands beyond the size limit")
		}
		dst := filepath.Join(temp, filepath.FromSlash(path.Clean(name)))
		rel, err := filepath.Rel(temp, dst)
		if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
			return errors.New("archive path traversal rejected")
		}
		if entry.FileInfo().IsDir() {
			if err = os.MkdirAll(dst, 0755); err != nil {
				return err
			}
			continue
		}
		if err = os.MkdirAll(filepath.Dir(dst), 0755); err != nil {
			return err
		}
		in, err := entry.Open()
		if err != nil {
			return err
		}
		out, err := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
		if err != nil {
			_ = in.Close()
			return err
		}
		_, copyErr := io.Copy(out, io.LimitReader(in, maxArchiveSize+1))
		closeInErr := in.Close()
		closeOutErr := out.Close()
		for _, currentErr := range []error{copyErr, closeInErr, closeOutErr} {
			if currentErr != nil {
				return currentErr
			}
		}
	}
	return os.Rename(temp, target)
}

func (s *server) upload(r *http.Request, target string, replace bool) ([]string, error) {
	if r.MultipartForm == nil {
		return nil, errors.New("multipart upload required")
	}
	keys := make([]string, 0, len(r.MultipartForm.File))
	for key := range r.MultipartForm.File {
		if key == "upload" || strings.HasPrefix(key, "upload[") {
			keys = append(keys, key)
		}
	}
	sort.Strings(keys)
	result := make([]string, 0)
	for _, key := range keys {
		for _, header := range r.MultipartForm.File[key] {
			name := path.Base(strings.ReplaceAll(header.Filename, "\\", "/"))
			if name == "." || name == "/" || name == "" || name == ".." {
				return nil, errors.New("invalid upload filename")
			}
			dst, err := s.resolve(filepath.ToSlash(filepath.Join(s.virtualPath(target), name)), true)
			if err != nil {
				return nil, err
			}
			if !s.allowed(dst) {
				return nil, errors.New("file extension is not allowed")
			}
			if !replace {
				dst, err = uniquePath(dst)
				if err != nil {
					return nil, err
				}
			}
			in, err := header.Open()
			if err != nil {
				return nil, err
			}
			out, err := os.OpenFile(dst, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0644)
			if err != nil {
				_ = in.Close()
				return nil, err
			}
			n, copyErr := io.Copy(out, io.LimitReader(in, maxFileSize+1))
			closeInErr := in.Close()
			closeOutErr := out.Close()
			if n > maxFileSize {
				_ = os.Remove(dst)
				return nil, errors.New("uploaded file exceeds the size limit")
			}
			if copyErr != nil {
				return nil, copyErr
			}
			if closeInErr != nil {
				return nil, closeInErr
			}
			if closeOutErr != nil {
				return nil, closeOutErr
			}
			result = append(result, filepath.Base(dst))
		}
	}
	return result, nil
}

func (s *server) convertImage(source, target, format string) error {
	in, err := os.Open(source)
	if err != nil {
		return err
	}
	defer in.Close()
	img, _, err := image.Decode(in)
	if err != nil {
		return fmt.Errorf("%w: %v", errUnsupported, err)
	}
	out, err := os.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if err != nil {
		return err
	}
	format = strings.TrimPrefix(strings.ToLower(format), ".")
	switch format {
	case "jpg", "jpeg":
		err = jpeg.Encode(out, img, &jpeg.Options{Quality: 75})
	case "png":
		err = png.Encode(out, img)
	case "gif":
		err = gif.Encode(out, img, nil)
	default:
		err = fmt.Errorf("%w: image format %q", errUnsupported, format)
	}
	closeErr := out.Close()
	if err != nil {
		_ = os.Remove(target)
		return err
	}
	return closeErr
}

func decodeParameters(raw string) ([]string, error) {
	if raw == "" {
		return nil, nil
	}
	values := strings.Split(raw, ",")
	decoded := make([]string, len(values))
	for i, value := range values {
		value = strings.ReplaceAll(value, " ", "+")
		data, err := base64.StdEncoding.DecodeString(value)
		if err != nil {
			data, err = base64.RawStdEncoding.DecodeString(strings.TrimRight(value, "="))
		}
		if err != nil {
			return nil, err
		}
		decoded[i] = string(data)
	}
	return decoded, nil
}

func parseExtensions(raw string) map[string]bool {
	if strings.TrimSpace(raw) == "" || strings.TrimSpace(raw) == "*" {
		return nil
	}
	result := make(map[string]bool)
	for _, ext := range strings.Split(raw, ",") {
		ext = strings.TrimSpace(strings.ToLower(ext))
		if ext != "" {
			if !strings.HasPrefix(ext, ".") {
				ext = "." + ext
			}
			result[ext] = true
		}
	}
	return result
}

func uniquePath(file string) (string, error) {
	if _, err := os.Lstat(file); errors.Is(err, os.ErrNotExist) {
		return file, nil
	} else if err != nil {
		return "", err
	}
	ext := filepath.Ext(file)
	base := strings.TrimSuffix(file, ext)
	for i := 1; i < 100000; i++ {
		candidate := fmt.Sprintf("%s_%d%s", base, i, ext)
		if _, err := os.Lstat(candidate); errors.Is(err, os.ErrNotExist) {
			return candidate, nil
		} else if err != nil {
			return "", err
		}
	}
	return "", errors.New("cannot find a unique filename")
}

func sameOrigin(r *http.Request) bool {
	if r.Header.Get("Sec-Fetch-Site") == "cross-site" {
		return false
	}
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}
	parsed, err := url.Parse(origin)
	if err != nil || parsed.Host == "" {
		return false
	}
	return strings.EqualFold(parsed.Host, r.Host)
}

func isLoopbackHost(host string) bool {
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func inodeValue(info os.FileInfo) string {
	return strconv.FormatInt(info.ModTime().UnixNano(), 10)
}

func isDirectory(file string) bool {
	info, err := os.Stat(file)
	return err == nil && info.IsDir()
}

func formatSize(size int64) string {
	units := []string{"", "KB", "MB", "GB", "TB"}
	value := float64(size)
	i := 0
	for value >= 1000 && i < len(units)-1 {
		value /= 1000
		i++
	}
	return fmt.Sprintf("%.2f %s", value, units[i])
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func writeJSON(w http.ResponseWriter, status int, value interface{}) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("JSON response failed: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, apiResponse{Status: "error", Data: message})
}

func argument(key string, defaults ...string) string {
	response := ""
	for _, arg := range os.Args {
		if strings.HasPrefix(arg, key+"=") {
			response = strings.SplitN(arg, "=", 2)[1]
			response = strings.Trim(response, "\"")
			return response
		}
	}
	if len(defaults) > 0 {
		return defaults[0]
	}
	return ""
}

func write(values ...interface{}) {
	originalFlags := log.Flags()
	log.SetFlags(0)
	log.Println(values...)
	log.SetFlags(originalFlags)
}
