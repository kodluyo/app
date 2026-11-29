//go:build linux

package main

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net"
	"os"
	"os/signal"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/unix"
)

var (
	bufferPool = sync.Pool{
		New: func() interface{} {
			return make([]byte, 32*1024) // 32KB Buffer
		},
	}
)

type RouteEntry struct {
	Pattern    string
	Host       string
	PathPrefix string
	Target     string
	NetType    string
	NetAddr    string
}

type RouterTable struct {
	routes atomic.Value
}

var router = &RouterTable{}

func loadRoutes(filename string) error {
	file, err := os.Open(filename)
	if err != nil {
		return err
	}
	defer file.Close()

	rawMap := make(map[string]string)
	if err := json.NewDecoder(file).Decode(&rawMap); err != nil {
		return err
	}

	var newRoutes []RouteEntry

	for domains, target := range rawMap {
		for _, domain := range strings.Split(domains, ",") {
			cleaned := strings.TrimSpace(domain)
			if cleaned == "" {
				continue
			}

			host := cleaned
			pathPrefix := "/"

			if idx := strings.IndexByte(cleaned, '/'); idx != -1 {
				host = cleaned[:idx]
				pathPrefix = cleaned[idx:]
			}

			netType, netAddr := "", ""
			if idx := strings.IndexByte(target, ':'); idx != -1 {
				netType = target[:idx]
				netAddr = target[idx+1:]
				if netType == "tcp" {
					netAddr = "127.0.0.1:" + netAddr
				}
			}

			newRoutes = append(newRoutes, RouteEntry{
				Pattern:    cleaned,
				Host:       host,
				PathPrefix: pathPrefix,
				Target:     target,
				NetType:    netType,
				NetAddr:    netAddr,
			})
		}
	}

	// Linear Search Optimizasyonu için uzunluğa göre büyükten küçüğe sıralama
	sort.Slice(newRoutes, func(i, j int) bool {
		if len(newRoutes[i].Pattern) != len(newRoutes[j].Pattern) {
			return len(newRoutes[i].Pattern) > len(newRoutes[j].Pattern)
		}
		return newRoutes[i].Pattern > newRoutes[j].Pattern
	})

	router.routes.Store(newRoutes)
	log.Printf("🔄 Rotalar yüklendi. Toplam rota sayısı: %d", len(newRoutes))
	return nil
}

func parseRequestTarget(buf []byte) (host string, path string) {
	idx := bytes.Index(buf, []byte("\r\n"))
	if idx == -1 {
		return "", ""
	}
	requestLine := buf[:idx]

	firstSpace := bytes.IndexByte(requestLine, ' ')
	if firstSpace != -1 {
		secondSpace := bytes.IndexByte(requestLine[firstSpace+1:], ' ')
		if secondSpace != -1 {
			path = bytesToString(requestLine[firstSpace+1 : firstSpace+1+secondSpace])
		}
	}

	rest := buf[idx+2:]
	for {
		nextLineIdx := bytes.Index(rest, []byte("\r\n"))
		if nextLineIdx <= 0 {
			break
		}
		line := rest[:nextLineIdx]
		if len(line) > 5 && bytes.EqualFold(line[:5], []byte("host:")) {
			host = bytesToString(bytes.TrimSpace(line[5:]))
			break
		}
		rest = rest[nextLineIdx+2:]
	}
	return host, path
}

func bytesToString(b []byte) string {
	return unsafe.String(unsafe.SliceData(b), len(b))
}

type ProxyServer struct {
	listener net.Listener
	limiter  chan struct{}
	wg       sync.WaitGroup
	shutdown atomic.Bool
}

func NewProxyServer(listenAddr string, maxConns int) (*ProxyServer, error) {
	// Eğer port başında ":" yoksa otomatik ekle (Örn: "80" -> ":80")
	if !strings.HasPrefix(listenAddr, ":") {
		listenAddr = ":" + listenAddr
	}

	listener, err := net.Listen("tcp", listenAddr)
	if err != nil {
		return nil, err
	}

	return &ProxyServer{
		listener: listener,
		limiter:  make(chan struct{}, maxConns),
	}, nil
}

func (s *ProxyServer) Start() {
	log.Printf("🚀 Ultra-Fast Proxy Başlatıldı | Adres: %s | Max Bağlantı (DDoS Koruması): %d", s.listener.Addr().String(), cap(s.limiter))

	for {
		clientConn, err := s.listener.Accept()
		if err != nil {
			if s.shutdown.Load() {
				return
			}
			log.Printf("Bağlantı kabul hatası: %v", err)
			continue
		}

		if tcpConn, ok := clientConn.(*net.TCPConn); ok {
			_ = tcpConn.SetNoDelay(true)
		}

		select {
		case s.limiter <- struct{}{}:
			s.wg.Add(1)
			go func(conn net.Conn) {
				defer func() {
					<-s.limiter
					s.wg.Done()
				}()
				s.handleConnection(conn)
			}(clientConn)
		default:
			clientConn.Close()
		}
	}
}

func (s *ProxyServer) Stop() {
	s.shutdown.Store(true)
	s.listener.Close()
	log.Println("🛑 Sunucu durduruluyor, aktif bağlantıların tamamlanması bekleniyor...")
	s.wg.Wait()
	log.Println("👋 Sunucu güvenli bir şekilde kapatıldı.")
}

func (s *ProxyServer) handleConnection(clientConn net.Conn) {
	defer clientConn.Close()

	_ = clientConn.SetReadDeadline(time.Now().Add(3 * time.Second))

	buf := bufferPool.Get().([]byte)
	defer bufferPool.Put(buf)

	n, err := clientConn.Read(buf)
	if err != nil || n == 0 {
		return
	}

	host, path := parseRequestTarget(buf[:n])
	route := resolveRoute(host, path)
	if route == nil || route.NetType == "" {
		return
	}

	backendConn, err := net.Dial(route.NetType, route.NetAddr)
	if err != nil {
		return
	}
	defer backendConn.Close()

	if _, err := backendConn.Write(buf[:n]); err != nil {
		return
	}

	errChan := make(chan error, 2)
	go proxyStreamZeroCopy(clientConn, backendConn, errChan)
	go proxyStreamZeroCopy(backendConn, clientConn, errChan)
	<-errChan
}

func resolveRoute(host, path string) *RouteEntry {
	val := router.routes.Load()
	if val == nil {
		return nil
	}
	routes := val.([]RouteEntry)
	var fallback *RouteEntry

	for i := range routes {
		entry := &routes[i]
		if entry.Host == "" {
			if fallback == nil && strings.HasPrefix(path, entry.PathPrefix) {
				fallback = entry
			}
			continue
		}

		if entry.Host == host {
			if entry.PathPrefix == "/" || strings.HasPrefix(path, entry.PathPrefix) {
				return entry
			}
		}
	}
	return fallback
}
func proxyStreamZeroCopy(src, dst net.Conn, errChan chan<- error) {
	rcSrc, err := src.(interface {
		SyscallConn() (syscall.RawConn, error)
	}).SyscallConn()
	if err != nil {
		errChan <- err
		return
	}

	rcDst, err := dst.(interface {
		SyscallConn() (syscall.RawConn, error)
	}).SyscallConn()
	if err != nil {
		errChan <- err
		return
	}

	var pipeFd [2]int
	if err := unix.Pipe2(pipeFd[:], unix.O_CLOEXEC|unix.O_NONBLOCK); err != nil {
		errChan <- err
		return
	}
	defer unix.Close(pipeFd[0])
	defer unix.Close(pipeFd[1])

	const bufSize = 64 * 1024 // Yüksek throughput için daha geniş chunk
	const spliceFlags = unix.SPLICE_F_MORE | unix.SPLICE_F_NONBLOCK

	var pipeBuffered int64

	for {
		// 1. Kaynaktan pipe'a oku (pipe'ta henüz yazılmamış veri varsa önce onu boşalt)
		if pipeBuffered == 0 {
			var readErr error
			var n int64

			err := rcSrc.Read(func(fd uintptr) bool {
				n, readErr = unix.Splice(int(fd), nil, pipeFd[1], nil, bufSize, spliceFlags)
				if readErr == unix.EAGAIN || readErr == unix.EWOULDBLOCK {
					return false // Go poller socket okunabilir olana kadar beklesin
				}
				return true
			})
			if err != nil {
				errChan <- err
				return
			}
			if readErr == unix.EAGAIN || readErr == unix.EWOULDBLOCK {
				continue
			}
			if readErr != nil {
				errChan <- readErr
				return
			}
			if n == 0 {
				errChan <- io.EOF
				return
			}
			pipeBuffered = n
		}

		// 2. Pipe'tan hedefe yaz (kısmi yazımlarda kalan byte'ları tüket)
		for pipeBuffered > 0 {
			var writeErr error
			var n int64

			err := rcDst.Write(func(fd uintptr) bool {
				n, writeErr = unix.Splice(pipeFd[0], nil, int(fd), nil, int(pipeBuffered), spliceFlags)
				if writeErr == unix.EAGAIN || writeErr == unix.EWOULDBLOCK {
					return false // Go poller socket yazılabilir olana kadar beklesin
				}
				return true
			})
			if err != nil {
				errChan <- err
				return
			}
			if writeErr == unix.EAGAIN || writeErr == unix.EWOULDBLOCK {
				break
			}
			if writeErr != nil {
				errChan <- writeErr
				return
			}
			if n == 0 {
				errChan <- io.ErrShortWrite
				return
			}
			pipeBuffered -= n
		}
	}
}

func main() {
	// Özel argument fonksiyonu ile parametreleri okuma
	port := argument("port", "8080")
	configPath := argument("config", "router.json")

	// max parametresini string alıp int değerine çevirelim (Varsayılan: 4000)
	maxConnsStr := argument("max", "4000")
	maxConns := 4000
	maxConns, err := strconv.Atoi(maxConnsStr)
	if err != nil {
		maxConns = 4000
	}

	if err := loadRoutes(configPath); err != nil {
		log.Fatalf("Router dosyası yüklenemedi: %v", err)
	}

	server, err := NewProxyServer(port, maxConns)
	if err != nil {
		log.Fatalf("Sunucu başlatılamadı: %v", err)
	}

	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGHUP, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		for sig := range sigChan {
			switch sig {
			case syscall.SIGHUP:
				log.Println("🔄 SIGHUP sinyali alındı, router.json yenileniyor...")
				_ = loadRoutes(configPath)
			case syscall.SIGINT, syscall.SIGTERM:
				log.Println("🛑 Kapatma sinyali alındı...")
				server.Stop()
				os.Exit(0)
			}
		}
	}()

	server.Start()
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
