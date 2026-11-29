package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/creack/pty"
	"github.com/gorilla/websocket"
)

type ResizeMessage struct {
	Type string `json:"type"`
	Cols uint16 `json:"cols"`
	Rows uint16 `json:"rows"`
}

type authConfig struct {
	authKey string
	authVal string
	forwVal string
	target  string
}

var (
	cfg authConfig
	mu  sync.RWMutex
)

func randomHex(byteLen int) string {
	if byteLen < 4 {
		byteLen = 4
	}
	b := make([]byte, byteLen)
	if _, err := rand.Read(b); err != nil {
		log.Fatalf("[X] rastgele deger uretilemedi: %v", err)
	}
	return strings.ToUpper(hex.EncodeToString(b))
}

func printUsage() {
	fmt.Println("USAGE:")
	fmt.Println("port=(listener port or unixsocket)")
	fmt.Println("forw=(target port or unixsocket)")
}

func isUnixSocketAddr(target string) bool {
	return strings.HasPrefix(target, "/") || strings.HasPrefix(target, "./") || strings.HasSuffix(target, ".sock")
}

func normalizeAddr(target string) (network string, addr string) {
	if isUnixSocketAddr(target) {
		return "unix", target
	}
	if !strings.Contains(target, ":") {
		return "tcp", ":" + target
	}
	return "tcp", target
}

func isLocalRequest(r *http.Request) bool {
	if r.RemoteAddr == "" || r.RemoteAddr == "@" || (!strings.Contains(r.RemoteAddr, ":") && !strings.Contains(r.RemoteAddr, ".")) {
		return true
	}

	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	return host == "127.0.0.1" || host == "::1" || host == "localhost"
}

func isAllowedOrigin(r *http.Request) bool {
	if isLocalRequest(r) {
		return true
	}

	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}

	u, err := url.Parse(origin)
	if err != nil {
		return false
	}

	targetHost := r.Header.Get("X-Forwarded-Host")
	if targetHost == "" {
		targetHost = r.Host
	}

	return strings.EqualFold(u.Host, targetHost)
}

var upgrader = websocket.Upgrader{
	CheckOrigin: isAllowedOrigin,
}

const loginHTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Auth Required</title>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      width: 100%;
      background: #0d0d0d;
      color: #eee;
      font-family: monospace;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .box {
      width: 340px;
      padding: 24px;
      border: 1px solid #2b2b2b;
      background: #151515;
      border-radius: 6px;
    }
    input {
      width: 100%;
      padding: 10px;
      margin: 8px 0;
      border: 1px solid #333;
      background: #222;
      color: #fff;
      border-radius: 5px;
      text-align: center;
      font-family: monospace;
      box-sizing: border-box;
    }
    button {
      width: 100%;
      padding: 10px;
      margin-top: 10px;
      background: #2b2b2b;
      color: white;
      border: none;
      border-radius: 5px;
      font-family: monospace;
      text-align: center;
      cursor: pointer;
    }
    button:hover {
      background: #3d3d3d;
    }
  </style>
</head>
<body>
  <form class="box" method="POST" action="/login">
    <input type="text" name="username" placeholder="Key" autocomplete="off" required />
    <input type="password" name="password" placeholder="Secret" autocomplete="off" required />
    <button type="submit">ENTER</button>
  </form>
</body>
</html>`

const terminalHTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>ⵌ Terminal</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/xterm/css/xterm.css" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      width: 100%;
      background: black;
      overflow: hidden;
    }
    #terminal {
      height: 100vh;
      width: 100vw;
    }
  </style>
</head>
<body>
  <div id="terminal"></div>
  <script src="https://cdn.jsdelivr.net/npm/xterm/lib/xterm.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/xterm-addon-fit/lib/xterm-addon-fit.js"></script>
  <script>
    const term = new Terminal({
      cursorBlink: true,
      macOptionIsMeta: true,
      scrollback: 1000
    });

    const fitAddon = new FitAddon.FitAddon();
    term.loadAddon(fitAddon);
    term.open(document.getElementById('terminal'));
    fitAddon.fit();

    let socket;
    let start = new URLSearchParams(window.location.search).get('run');

    function sendResize() {
      if (socket && socket.readyState === WebSocket.OPEN) {
        fitAddon.fit();
        socket.send(JSON.stringify({
          type: "resize",
          cols: term.cols,
          rows: term.rows
        }));
      }
    }

    function init() {
      const protocol = location.protocol === "http:" ? "ws" : "wss";
      const basePath = location.pathname.replace(/\/+$/, "");
      const wsUrl = protocol + "://" + location.host + basePath + "/ws";

      socket = new WebSocket(wsUrl);
      socket.binaryType = "arraybuffer";

      socket.onopen = () => {
        term.write("┌────────────────────────────────────────────────┐\r\n");
        term.write("│          Connected to terminal.                │\r\n");
        term.write("└────────────────────────────────────────────────┘\r\n");
        sendResize();
        if (start) {
          socket.send(start + "\n");
          start = "";
        }
      };

      socket.onmessage = (event) => {
        const data = new Uint8Array(event.data);
        term.write(new TextDecoder("utf-8", { fatal: false }).decode(data));
      };

      socket.onclose = () => {
        term.write("┌────────────────────────────────────────────────┐\r\n");
        term.write("│ !!!     Disconnected from terminal. Retry   !!! │\r\n");
        term.write("└────────────────────────────────────────────────┘\r\n");
        setTimeout(init, 2000);
      };
    }

    init();

    term.onData(data => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(data);
      }
    });

    let resizeTimeout;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        sendResize();
      }, 100);
    });

    window.addEventListener("keydown", async (e) => {
      if (e.ctrlKey && e.shiftKey && e.code === "KeyC") {
        e.preventDefault();
        const selected = term.getSelection();
        if (selected) {
          await CopyText(selected);
        }
      }
    });

    async function CopyText(text) {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return;
      }
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
  </script>
</body>
</html>`

func getRealIP(r *http.Request) string {
	forwarded := r.Header.Get("X-Forwarded-For")
	if forwarded != "" {
		ips := strings.Split(forwarded, ",")
		clientIP := strings.TrimSpace(ips[0])
		if clientIP != "" {
			return clientIP
		}
	}

	realIP := r.Header.Get("X-Real-IP")
	if realIP != "" {
		return realIP
	}

	if r.RemoteAddr == "" || r.RemoteAddr == "@" {
		return "unix-socket"
	}

	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func logWithIP(r *http.Request, format string, v ...interface{}) {
	ip := getRealIP(r)
	msg := fmt.Sprintf(format, v...)
	fmt.Printf("%s %s\n", ip, msg)
}

func isAuthenticated(r *http.Request) bool {
	mu.RLock()
	defer mu.RUnlock()

	cAuth, err1 := r.Cookie("auth")
	cForw, err2 := r.Cookie("forw")
	if err1 != nil || err2 != nil {
		return false
	}
	return cAuth.Value == cfg.authVal && cForw.Value == cfg.forwVal
}

func handleLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
		return
	}

	if err := r.ParseForm(); err != nil {
		http.Error(w, "Bad Request", http.StatusBadRequest)
		return
	}

	mu.RLock()
	authKey := cfg.authKey
	authVal := cfg.authVal
	forwVal := cfg.forwVal
	mu.RUnlock()

	submittedKey := strings.TrimSpace(r.FormValue("username"))
	submittedVal := strings.TrimSpace(r.FormValue("password"))

	if submittedKey != authKey || submittedVal != authVal {
		logWithIP(r, "AUTH> Failed login attempt")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     "auth",
		Value:    authVal,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
	http.SetCookie(w, &http.Cookie{
		Name:     "forw",
		Value:    forwVal,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})

	logWithIP(r, "AUTH> Authenticated successfully")
	http.Redirect(w, r, "/", http.StatusFound)
}

func handleWS(w http.ResponseWriter, r *http.Request) {
	logWithIP(r, "REQUEST> WS Connection -> %s", r.URL.Path)

	if !isAuthenticated(r) {
		logWithIP(r, "REQUEST> Unauthorized WS attempt")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("WebSocket upgrade error:", err)
		return
	}
	defer conn.Close()

	conn.SetReadLimit(4096)
	conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	conn.SetPongHandler(func(string) error {
		conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for range ticker.C {
			if err := conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}()

	cmd := exec.Command("bash", "--noprofile", "--norc")
	rootname := argument("name", "root")
	customPrompt := "PS1=\\[\\e[1;92m\\]" + rootname + "\\[\\e[0m\\]:\\w\\$ "
	cmd.Env = append(os.Environ(), "TERM=xterm-256color", customPrompt)
	cmd.Dir = "/"

	ptmx, err := pty.Start(cmd)
	if err != nil {
		log.Println("PTY start error:", err)
		return
	}
	defer func() {
		_ = ptmx.Close()
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
	}()

	go func() {
		buf := make([]byte, 4096)
		for {
			n, err := ptmx.Read(buf)
			if err != nil {
				return
			}
			if err := conn.WriteMessage(websocket.BinaryMessage, buf[:n]); err != nil {
				return
			}
		}
	}()

	var cmdBuffer []byte

	for {
		mt, msg, err := conn.ReadMessage()
		if err != nil {
			return
		}

		if mt != websocket.TextMessage && mt != websocket.BinaryMessage {
			continue
		}

		var resizeMsg ResizeMessage
		if json.Unmarshal(msg, &resizeMsg) == nil && resizeMsg.Type == "resize" {
			if resizeMsg.Cols > 0 && resizeMsg.Rows > 0 {
				_ = pty.Setsize(ptmx, &pty.Winsize{
					Cols: resizeMsg.Cols,
					Rows: resizeMsg.Rows,
				})
			}
			continue
		}

		for _, b := range msg {
			switch b {
			case '\r', '\n':
				if len(cmdBuffer) > 0 {
					logWithIP(r, "COMMAND> %s", string(cmdBuffer))
					cmdBuffer = nil
				}
			case 127, '\b':
				if len(cmdBuffer) > 0 {
					cmdBuffer = cmdBuffer[:len(cmdBuffer)-1]
				}
			default:
				if b >= 32 && b < 127 {
					cmdBuffer = append(cmdBuffer, b)
				}
			}
		}

		_, err = ptmx.Write(msg)
		if err != nil {
			return
		}
	}
}

func createListener(target string) (net.Listener, string, error) {
	network, addr := normalizeAddr(target)
	if network == "unix" {
		dir := filepath.Dir(addr)
		if dir != "." && dir != "" {
			if err := os.MkdirAll(dir, 0755); err != nil {
				return nil, "", fmt.Errorf("socket dizini olusturulamadi: %w", err)
			}
		}
		if err := os.Remove(addr); err != nil && !os.IsNotExist(err) {
			return nil, "", fmt.Errorf("eski socket dosyasi silinemedi: %w", err)
		}
		ln, err := net.Listen("unix", addr)
		if err != nil {
			return nil, "", err
		}
		_ = os.Chmod(addr, 0666)
		return ln, "unix", nil
	}

	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return nil, "", err
	}
	return ln, "tcp", nil
}

func argument(key string, defaults ...string) string {
	prefix := key + "="
	for _, arg := range os.Args[1:] {
		if strings.HasPrefix(arg, prefix) {
			val := strings.TrimPrefix(arg, prefix)
			val = strings.Trim(val, `"'`)
			return val
		}
	}
	if len(defaults) > 0 {
		return defaults[0]
	}
	return ""
}

func main() {
	port := argument("port")
	forw := argument("forw")
	base := argument("base")

	if port == "" || forw == "" {
		printUsage()
		return
	}

	authKey := randomHex(4) // 8 hex karakter
	authVal := randomHex(4) // 8 hex karakter
	forwVal := randomHex(4) // 8 hex karakter

	mu.Lock()
	cfg = authConfig{
		authKey: authKey,
		authVal: authVal,
		forwVal: forwVal,
		target:  forw,
	}
	mu.Unlock()

	listener, mode, err := createListener(port)
	if err != nil {
		log.Fatalf("[X] listener error (%s): %v", port, err)
	}

	if mode == "unix" {
		sigChan := make(chan os.Signal, 1)
		signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)
		go func() {
			<-sigChan
			_ = listener.Close()
			_ = os.Remove(port)
			os.Exit(0)
		}()
	}

	targetNet, targetAddr := normalizeAddr(forw)
	fmt.Printf("[*] Listener aktif (%s): %s\n", mode, listener.Addr().String())
	fmt.Printf("[*] Hedef (Target) (%s): %s\n", targetNet, targetAddr)
	fmt.Printf("[*] Auth Key: %s\n", authKey)
	fmt.Printf("[*] Auth Secret: %s\n", authVal)
	fmt.Printf("[*] Forward Token: %s\n", forwVal)

	wsPath := "/ws"
	if base != "" {
		wsPath = "/" + strings.Trim(base, "/") + "/ws"
	}

	http.HandleFunc("/login", handleLogin)
	http.HandleFunc(wsPath, handleWS)
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		logWithIP(r, "REQUEST> HTTP GET %s", r.URL.Path)

		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, private")
		w.Header().Set("Pragma", "no-cache")

		if !isAuthenticated(r) {
			_, _ = w.Write([]byte(loginHTML))
			return
		}

		_, _ = w.Write([]byte(terminalHTML))
	})

	log.Fatal(http.Serve(listener, nil))
}