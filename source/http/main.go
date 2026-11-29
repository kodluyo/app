package main

import (
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

func writeNoFile(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.WriteHeader(http.StatusNotFound)
	_, _ = fmt.Fprintln(w, "NoFile")
	_, _ = fmt.Fprintln(w)
	_, _ = fmt.Fprintln(w, "404")
	_, _ = fmt.Fprintln(w, "kodluyo/http server")
}

func normalizeBasePath(raw string) string {
	p := strings.TrimSpace(raw)
	if p == "" {
		return "/"
	}
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	p = path.Clean(p)
	if p == "." || p == "" {
		return "/"
	}
	return p
}

// resolveSafePath, rootDir dışına çıkılmayacak şekilde güvenli tam dosya yolunu üretir.
func resolveSafePath(rootDir, basePath, reqURLPath string) (string, bool) {
	cleanURL := path.Clean("/" + reqURLPath)

	rel := cleanURL
	if basePath != "/" {
		if cleanURL == basePath {
			rel = "/"
		} else if strings.HasPrefix(cleanURL, basePath+"/") {
			rel = strings.TrimPrefix(cleanURL, basePath)
		} else {
			return "", false
		}
	}

	relClean := path.Clean("/" + rel)
	relTrimmed := strings.TrimPrefix(relClean, "/")
	if relTrimmed == "" {
		relTrimmed = "."
	}

	rootAbs, err := filepath.Abs(rootDir)
	if err != nil {
		return "", false
	}

	fullPath := filepath.Join(rootAbs, filepath.FromSlash(relTrimmed))
	fullAbs, err := filepath.Abs(fullPath)
	if err != nil {
		return "", false
	}

	// rootAbs sınırının dışına çıkılmasını engelle
	if fullAbs != rootAbs && !strings.HasPrefix(fullAbs, rootAbs+string(filepath.Separator)) {
		return "", false
	}

	// Sembolik link varsa hedefinin de rootAbs içinde kaldığını doğrula
	resolvedRoot, err := filepath.EvalSymlinks(rootAbs)
	if err != nil {
		return "", false
	}
	resolvedTarget, err := filepath.EvalSymlinks(fullAbs)
	if err != nil {
		return "", false
	}

	if resolvedTarget != resolvedRoot && !strings.HasPrefix(resolvedTarget, resolvedRoot+string(filepath.Separator)) {
		return "", false
	}

	return resolvedTarget, true
}

// resolveTargetFile, istek için sunulması gereken nihai dosya yolunu döndürür.
func resolveTargetFile(rootDir, basePath, reqURLPath string) (string, bool) {
	targetPath, ok := resolveSafePath(rootDir, basePath, reqURLPath)
	if !ok {
		return "", false
	}

	info, err := os.Stat(targetPath)
	if err != nil {
		return "", false
	}

	// Dizin ise yalnızca içinde index.html varsa sun; yoksa NoFile + 404
	if info.IsDir() {
		indexPath := filepath.Join(targetPath, "index.html")
		idxInfo, idxErr := os.Stat(indexPath)
		if idxErr != nil || idxInfo.IsDir() {
			return "", false
		}
		return indexPath, true
	}

	return targetPath, true
}

func extractClientIP(remoteAddr string) string {
	host, _, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		return strings.TrimSpace(remoteAddr)
	}
	return host
}

func csvEscape(val string) string {
	val = strings.ReplaceAll(val, "\r", " ")
	val = strings.ReplaceAll(val, "\n", " ")
	if strings.ContainsAny(val, ",\"") {
		return `"` + strings.ReplaceAll(val, `"`, `""`) + `"`
	}
	return val
}

func printStdout(format string, args ...any) {
	_, _ = fmt.Fprintf(os.Stdout, format, args...)
	_ = os.Stdout.Sync()
}

func logRequestCSV(r *http.Request, resolvedFile string) {
	now := time.Now().Format("2006-01-02 15:04:05.000")
	method := fmt.Sprintf("%8s", r.Method)
	ip := "[" + extractClientIP(r.RemoteAddr) + "]"
	reqPath := r.URL.RequestURI()
	if reqPath == "" {
		reqPath = r.URL.Path
	}
	if resolvedFile == "" {
		resolvedFile = "-"
	}

	printStdout("%s,%s,%s,%s,%s\n",
		csvEscape(now),
		method,
		csvEscape(ip),
		csvEscape(reqPath),
		csvEscape(resolvedFile),
	)
}

func createListener(target string) (net.Listener, string, bool, error) {
	if strings.HasPrefix(target, "/") || strings.HasSuffix(target, ".sock") {
		if err := os.MkdirAll(filepath.Dir(target), 0755); err != nil {
			return nil, "", true, fmt.Errorf("socket klasörü oluşturulamadı: %w", err)
		}
		if err := os.Remove(target); err != nil && !os.IsNotExist(err) {
			return nil, "", true, fmt.Errorf("eski socket dosyası silinemedi: %w", err)
		}

		ln, err := net.Listen("unix", target)
		if err != nil {
			return nil, "", true, err
		}
		return ln, "unix://" + target, true, nil
	}

	addr := target
	if !strings.Contains(target, ":") {
		addr = ":" + target
	}

	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return nil, "", false, err
	}
	return ln, "http://" + addr, false, nil
}

func argument(key string, defaults ...string) string {
	for _, arg := range os.Args {
		if strings.HasPrefix(arg, key+"=") {
			response := strings.SplitN(arg, "=", 2)[1]
			response = strings.Trim(response, "\"")
			return response
		}
	}
	if len(defaults) > 0 {
		return defaults[0]
	}
	return ""
}

func main() {
	port := argument("port", "")
	if port == "" || port == "0" {
		log.Fatalf("[X] port=80, port=0.0.0.0:80 veya port=/web/socket/example.sock şeklinde atama yapınız!")
	}

	basePath := normalizeBasePath(argument("path", "/"))

	currentDir, err := os.Getwd()
	if err != nil {
		log.Fatalf("[X] Klasör yolu alınamadı: %v", err)
	}

	listener, displayAddr, isUnix, err := createListener(port)
	if err != nil {
		log.Fatalf("[X] Dinleyici başlatılamadı: %v", err)
	}
	defer func() {
		_ = listener.Close()
		if isUnix {
			_ = os.Remove(port)
		}
	}()

	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
		w.Header().Set("Pragma", "no-cache")
		w.Header().Set("Expires", "0")

		targetPath, ok := resolveTargetFile(currentDir, basePath, r.URL.Path)
		logRequestCSV(r, targetPath)

		if !ok {
			writeNoFile(w)
			return
		}

		info, err := os.Stat(targetPath)
		if err != nil {
			writeNoFile(w)
			return
		}

		file, err := os.Open(targetPath)
		if err != nil {
			writeNoFile(w)
			return
		}
		defer func() {
			_ = file.Close()
		}()

		modTime := info.ModTime()
		http.ServeContent(w, r, filepath.Base(targetPath), modTime, file)
	})

	server := &http.Server{
		Handler: mux,
	}

	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)
	go func() {
		<-sigChan
		printStdout("\n[!] Kapatılıyor...\n")
		_ = server.Close()
		_ = listener.Close()
		if isUnix {
			_ = os.Remove(port)
		}
	}()


	printStdout("HTTP SERVER")
	printStdout("[+] Sunucu başlatıldı: %s\n", displayAddr)
	printStdout("[+] Base path: %s\n", basePath)
	printStdout("[+] Sunulan klasör: %s\n", currentDir)
	printStdout("[+] Çıkış için CTRL+C tuşlarına basın.\n")
	printStdout("TIME,METHOD,IP,REQUEST,FILE\n")

	if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
		_ = time.Second
		log.Fatalf("[X] Sunucu durduruldu: %v", err)
	}
}