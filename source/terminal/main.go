package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"strings"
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

func isUnixSocketAddr(target string) bool {
	return strings.HasPrefix(target, "/") || strings.HasPrefix(target, "./") || strings.HasSuffix(target, ".sock")
}

func isLocalRequest(r *http.Request) bool {
	// Unix socket bağlantılarında RemoteAddr IP:Port formatında değildir
	if r.RemoteAddr == "" || r.RemoteAddr == "@" || !strings.Contains(r.RemoteAddr, ":") && !strings.Contains(r.RemoteAddr, ".") {
		return true
	}

	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	return host == "127.0.0.1" || host == "::1" || host == "localhost"
}

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return isLocalRequest(r)
	},
}

const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <link type="image/x-icon" rel="shortcut icon" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAABTklEQVR4AeyawQ3CMAxFC0cYB9aAdWAEWAfWgHHgCu7NjfLlcEmL/0exRBxZqb+fG1qxHsg/EoAcgEEEiAByBdQC5ADoJqgWUAuQK6AWIAeg6RTYmUgvsw+wg/lrI4o71YJ6++haoBRYApSKsM1FAFvFy3w9Aeiu/bCgjRkaN1uonRBR3AXEdT0dvAB2PXxDAvDVfJqxCJjqwTfzBDwt/a3ZqrC9zd9maBxtoYwZ51HcGcRdzd9teAG6bbqkjSTAkqoxx7WIgDlU77lntJcIiBTKvu4J0NNg9mrX8vME1NbT+yRA+hIHCYoAJ5CeBp0YNF/VAjSlBomKACAMjVsEZCv1r/m0EIB+H4xvfke7g02juK5vf8E1Nv1FBsWm8LcQkCJRlIQEQMqw+EUAS6VRniIAKcPiFwEslUZ5igCkDItfBLBUGuX59wSgxFr9XwAAAP//vIyVjAAAAAZJREFUAwCC30CBHSGbYAAAAABJRU5ErkJggg==">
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
      background: #333;
      color: white;
      border: none;
      border-radius: 5px;
      font-family: monospace;
      text-align: center;
      cursor: pointer;
    }
    button:hover {
      background: #444;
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
      const wsUrl = protocol+"://"+(location.host + "/" + location.pathname + "/ws").split(/\/+/).join("/");
      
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
        term.write('│ !!!     Disconnected from terminal. Retry   !!! │\r\n');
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

func handleWS(w http.ResponseWriter, r *http.Request) {
	logWithIP(r, "REQUEST> WS Connection -> %s", r.URL.Path)

	if access(r) {
		logWithIP(r, "REQUEST> Forbidden WS access attempt")
		http.Error(w, "Permission Denied: 127.0.0.1", http.StatusForbidden)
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

func access(r *http.Request) bool {
	return !isLocalRequest(r)
}

func createListener(target string) (net.Listener, string, error) {
	if isUnixSocketAddr(target) {
		dir := filepath.Dir(target)
		if dir != "." && dir != "" {
			if err := os.MkdirAll(dir, 0755); err != nil {
				return nil, "", fmt.Errorf("socket dizini olusturulamadi: %w", err)
			}
		}
		// Önceki çalışmadan kalan socket dosyasını temizle
		if err := os.Remove(target); err != nil && !os.IsNotExist(err) {
			return nil, "", fmt.Errorf("eski socket dosyasi silinemedi: %w", err)
		}
		ln, err := net.Listen("unix", target)
		if err != nil {
			return nil, "", err
		}
		// Reverse proxy (Nginx, Caddy vb.) erişebilsin diye socket izni
		_ = os.Chmod(target, 0666)
		return ln, "unix", nil
	}

	addr := target
	if !strings.Contains(target, ":") {
		addr = ":" + target
	}
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return nil, "", err
	}
	return ln, "tcp", nil
}

func main() {
	port := argument("port")
	base := argument("base")
	if port == "" {
		log.Fatal("[X] server port not defined")
		return
	}

	listener, mode, err := createListener(port)
	if err != nil {
		log.Fatalf("[X] listener error (%s): %v", port, err)
	}

	// Kapanırken Unix socket dosyasını temizle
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

	table("TERMINAL STARTED:" + port)
	write("mode=", mode)
	write("port=", port)
	write("base=", base)
	write(base + "/ws")

	http.HandleFunc(base+"/ws", func(w http.ResponseWriter, r *http.Request) {
		handleWS(w, r)
	})

	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		logWithIP(r, "REQUEST> HTTP GET %s", r.URL.Path)

		if access(r) {
			logWithIP(r, "REQUEST> Forbidden HTTP access attempt")
			http.Error(w, "Permission Denied: 127.0.0.1", http.StatusForbidden)
			return
		}

		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, private")
		w.Header().Set("Pragma", "no-cache")
		w.Write([]byte(htmlContent))
	})

	log.Fatal(http.Serve(listener, nil))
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

func center(text string) string {
	const width = 48
	if len(text) >= width {
		return text
	}
	padding := (width - len(text)) / 2
	return strings.Repeat(" ", padding) + text + strings.Repeat(" ", width-len(text)-padding)
}

func table(name string) {
	write("╔════════════════════════════════════════════════╗")
	write("║" + center(name) + "║")
	write("╚════════════════════════════════════════════════╝")
}