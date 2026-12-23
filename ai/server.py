"""Loopback-only companion. No document uploads, arbitrary file routes, or request logs."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import unquote
from urllib.request import build_opener,ProxyHandler
import contextlib,json,os,secrets,subprocess,sys,threading,time

APP=Path(__file__).resolve().parent
ROOT=APP.parent
HOME=ROOT/'.ai'
sys.path[:0]=[str(APP),str(HOME/'lib')]
import writing
import history

PORT=48681
HOST='127.0.0.1'
ADDRESS=f'{HOST}:{PORT}'
ORIGIN='http://'+ADDRESS
TOKEN=secrets.token_hex(32)
SESSION=HOME/'session.js'
LINK=('window.ChunklySession="'+TOKEN+'";').encode()
WRITING=threading.Lock()
SPEECH=threading.Lock()
QUIT=threading.Event()
last_use=time.monotonic()

def installed():
    return {'speech':all((HOME/name).is_file() for name in [
        'lib/opengop/__init__.py','lib/onnxruntime/__init__.py','lib/numpy/__init__.py',
        'lib/scipy/__init__.py','lib/soundfile.py','models/english/encoder_ctc_superb_int8.onnx',
        'models/english/mini_gopt_scorer.onnx','models/english/tier1_utterance_head.json',
        'models/english/model_config.json']),
        'writing':writing.BINARY.is_file() and writing.MODEL.is_file() and
        (writing.BINARY.parent/'llama-server-impl.dll').is_file()}

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def setup(self):
        super().setup()
        self.connection.settimeout(25)

    def allowed(self):
        return self.headers.get('Host')==ADDRESS and self.headers.get('Origin',ORIGIN) in ('null',ORIGIN)

    def send(self,code,value,content='application/json; charset=utf-8'):
        if not isinstance(value,bytes):
            value=json.dumps(value,ensure_ascii=False,allow_nan=False).encode()
        self.send_response(code)
        self.send_header('Content-Type',content)
        self.send_header('Content-Length',str(len(value)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Referrer-Policy','no-referrer')
        if self.path.startswith('/api/') and self.allowed():
            self.send_header('Access-Control-Allow-Origin',self.headers.get('Origin',ORIGIN))
            self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers','Content-Type, X-Chunkly-Key, X-Reference')
            self.send_header('Access-Control-Allow-Private-Network','true')
            self.send_header('Vary','Origin')
        else:self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.end_headers()
        if value:self.wfile.write(value)

    def do_GET(self):
        if not self.allowed():return self.send(403,{})
        path=self.path.split('?',1)[0]
        if path=='/health':return self.send(200,{'app':'chunkly-local-1'})
        if path in ('/','/index.html'):
            return self.send(200,(ROOT/'index.html').read_bytes(),'text/html; charset=utf-8')
        if path=='/.ai/session.js' and self.headers.get('Sec-Fetch-Site','') in ('same-origin','none',''):
            return self.send(200,LINK,'application/javascript')
        return self.send(404,{})

    def do_OPTIONS(self):
        if not self.allowed() or not self.path.startswith('/api/'):return self.send(403,{})
        self.send(204,b'')

    def do_POST(self):
        global last_use
        key=self.headers.get('X-Chunkly-Key','')
        if not self.allowed() or not secrets.compare_digest(key.encode(),TOKEN.encode()):
            return self.send(403,{'error':'AI 会话已过期，请重试。'})
        if self.path=='/api/status':return self.send(200,installed())
        last_use=time.monotonic()
        if self.path in ('/api/save','/api/list','/api/load'):
            action=self.path[5:]
            length=self.headers.get('Content-Length','')
            if not length.isdecimal() or len(length)>9 or not 0<int(length)<=(history.LIMIT+256 if action=='save' else 2048):
                return self.send(413,{'error':'请使用手动导出，当前备份超出限制。'})
            try:
                data=json.loads(self.rfile.read(int(length)))
                return self.send(200,history.handle(action,data))
            except (OSError,ValueError,RecursionError):
                return self.send(422,{'error':'无法读写本机备份。请检查可用空间或手动导出进度。'})
        if self.path=='/api/quit':
            if WRITING.locked() or SPEECH.locked():
                return self.send(409,{'error':'请等当前分析完成再退出。'})
            self.send(200,{'stopped':True});QUIT.set();return
        if self.path not in ('/api/writing','/api/speech'):return self.send(404,{})
        is_text=self.path=='/api/writing'
        lock=WRITING if is_text else SPEECH
        if not lock.acquire(blocking=False):
            return self.send(409,{'error':'上一次分析还没完成，请稍后再试。'})
        try:
            if not installed()['writing' if is_text else 'speech']:
                raise ValueError('本机 AI 组件不完整，查看项目说明可重新安装。')
            n=self.headers.get('Content-Length','')
            if not n.isdecimal() or len(n)>9 or not 0<int(n)<=(32000 if is_text else 606*32000):
                raise ValueError('内容为空或过长，请缩短后再试。')
            raw=self.rfile.read(int(n))
            if len(raw)!=int(n):raise ValueError('数据不完整，请重试。')
            if is_text:
                result=writing.assess(json.loads(raw))
            else:
                from pronunciation import score
                ref=unquote(self.headers.get('X-Reference',''))
                result=score(raw,ref)
            self.send(200,result)
        except (ConnectionError,TimeoutError):pass
        except ValueError as exc:
            msg=str(exc)
            if len(msg)>180 or not any('\u4e00'<=c<='\u9fff' for c in msg):
                msg='没有得到可靠结果。请试试更短、更清晰的内容。'
            self.send(422,{'error':msg})
        except ImportError:
            self.send(500,{'error':'本地发音运行库加载失败，请按使用说明修复 AI 组件。'})
        except Exception:
            self.send(500,{'error':'本次分析没有完成。请关掉占用内存的程序，缩短内容后再试。'})
        finally:
            last_use=time.monotonic()
            lock.release()

class LocalServer(ThreadingHTTPServer):
    allow_reuse_address=False
    daemon_threads=True
    def handle_error(self,*args):pass

def serve():
    with LocalServer((HOST,PORT),Handler) as local:
        local.timeout=1
        HOME.mkdir(exist_ok=True)
        SESSION.write_bytes(LINK)
        try:
            print('Chunkly AI listening on '+ORIGIN,flush=True)
            while not QUIT.is_set():
                local.handle_request()
                if WRITING.acquire(blocking=False):
                    try:writing.sleep_if_idle()
                    finally:WRITING.release()
                if time.monotonic()-last_use>7200 and not (WRITING.locked() or SPEECH.locked()):break
        finally:
            writing.stop()
            with contextlib.suppress(OSError):
                if SESSION.read_bytes()==LINK:SESSION.unlink()

def online():
    try:
        with build_opener(ProxyHandler({})).open(ORIGIN+'/health',timeout=.65) as res:
            if json.loads(res.read(100)).get('app')!='chunkly-local-1':return False
        # Reuse only a running instance associated with this project directory.
        if not SESSION.is_file():return False
        key=SESSION.read_text('ascii').split('"')[1]
        from urllib.request import Request
        req=Request(ORIGIN+'/api/status',data=b'',headers={'X-Chunkly-Key':key})
        with build_opener(ProxyHandler({})).open(req,timeout=1) as res:
            return 'speech' in json.loads(res.read(200))
    except (OSError,ValueError,IndexError,AttributeError):return False

def browser_window():
    """Use the existing browser profile so local file progress stays available."""
    page=ROOT/'index.html'
    if os.name=='nt':
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
                    r'Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.html\UserChoice') as key:
                prog_id=winreg.QueryValueEx(key,'ProgId')[0].lower()
        except OSError:
            prog_id=''
        exe='chrome.exe' if prog_id.startswith('chromehtml') else 'msedge.exe' if prog_id.startswith('msedgehtm') else None
        if exe:
            for hive in (winreg.HKEY_CURRENT_USER,winreg.HKEY_LOCAL_MACHINE):
                try:
                    with winreg.OpenKey(hive,r'Software\Microsoft\Windows\CurrentVersion\App Paths'+'\\'+exe) as key:
                        browser=Path(winreg.QueryValue(key,None).strip('"'))
                    if browser.name.lower()==exe and browser.is_file():
                        subprocess.Popen([str(browser),'--app='+page.as_uri()],cwd=ROOT,close_fds=True)
                        return
                except OSError:
                    continue
    os.startfile(str(page))

def launch(open_page=True,desktop=False):
    if not all(installed().values()):
        if desktop:
            browser_window()
            return
        raise SystemExit('缺少本地 AI 资源。请在项目目录按 README 的步骤安装。')
    if not online():
        child=subprocess.Popen([sys.executable,'-I',str(APP/'server.py')],cwd=ROOT,
                                stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,
                                creationflags=writing.NO_WINDOW)
        for i in range(40):
            if child.poll() is not None:break
            if online():break
            time.sleep(.2)
        if not online():
            if child.poll() is None:child.terminate()
            raise SystemExit('本机 AI 启动失败，请确认端口 48681 没有被其他程序占用。')
    if desktop:
        browser_window()
    elif open_page:
        # Keep using the same local file, browser storage and existing study records.
        os.startfile(str(ROOT/'index.html'))

if __name__=='__main__':
    if '--desktop' in sys.argv:
        try:launch(desktop=True)
        except (OSError,SystemExit):
            os.startfile(str(ROOT/'index.html'))
    elif '--open' in sys.argv or '--start' in sys.argv:launch('--open' in sys.argv)
    else:serve()
