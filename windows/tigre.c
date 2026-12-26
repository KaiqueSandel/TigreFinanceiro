// Tigre Financeiro. UI resources live in the PE and are served inside WebView2.
// No HTTP listener. The only writable finance files are inside LocalAppData.
#define COBJMACROS
#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <objbase.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <shellapi.h>
#include <wincrypt.h>
#include <dpapi.h>
#include <commdlg.h>
#include <wchar.h>
#include <stdlib.h>
#include <string.h>
#include <WebView2.h>
#define ROOT L"https://tigre.invalid/"
#define HOME ROOT L"index.html"
#define TITLE L"Tigre Financeiro 3.0 Beta"
#define CLASS L"TigreFinanceiroBeta3"
#define CAP 52000000
#define TRY(x) do{ HRESULT status=(x); if(FAILED(status))return fatal(L"Falha ao iniciar a interface WebView2.",status); }while(0)

static HWND mainWindow;
static ICoreWebView2Environment *environment;
static ICoreWebView2Controller *controller;
static ICoreWebView2 *view;
static wchar_t dir[MAX_PATH],primary[MAX_PATH],previous[MAX_PATH],profile[MAX_PATH];
static HRESULT fatal(const wchar_t *msg,HRESULT hr){
 wchar_t text[720];
 swprintf(text,720,L"%ls\n\nCódigo 0x%08lX",msg,(unsigned long)hr);
 MessageBoxW(mainWindow,text,TITLE,MB_ICONERROR|MB_OK);
 if(mainWindow)PostMessage(mainWindow,WM_CLOSE,0,0);
 return hr;
}
static BOOL resource(int id,const BYTE **p,DWORD *n){
 HMODULE mod=GetModuleHandleW(NULL);
 HRSRC res=FindResourceW(mod,MAKEINTRESOURCEW(id),RT_RCDATA);
 if(!res)return FALSE;
 HGLOBAL data=LoadResource(mod,res);
 *n=SizeofResource(mod,res);
 *p=data?(const BYTE*)LockResource(data):NULL;
 return *p&&*n;
}
static BOOL writeFile(const WCHAR *name,const BYTE *data,DWORD size){
 HANDLE f=CreateFileW(name,GENERIC_WRITE,0,NULL,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,NULL);
 if(f==INVALID_HANDLE_VALUE)return FALSE;
 DWORD n=0;
 BOOL ok=WriteFile(f,data,size,&n,NULL)&&n==size&&FlushFileBuffers(f);
 CloseHandle(f);
 return ok;
}
static BOOL path(WCHAR *out,const WCHAR *leaf){
 return PathCombineW(out,dir,leaf)!=NULL;
}
static BOOL paths(void){
 if(FAILED(SHGetFolderPathW(NULL,CSIDL_LOCAL_APPDATA|CSIDL_FLAG_CREATE,NULL,SHGFP_TYPE_CURRENT,dir)))return FALSE;
 if(wcslen(dir)>MAX_PATH-70||!PathAppendW(dir,L"TigreFinanceiroBeta"))return FALSE;
 if(!CreateDirectoryW(dir,NULL)&&GetLastError()!=ERROR_ALREADY_EXISTS)return FALSE;
 return path(primary,L"orcamento.dat")&&path(previous,L"anterior.dat")&&path(profile,L"Interface");
}
// Null pointer on error. Missing file returns the JSON literal null.
static wchar_t *readStore(const wchar_t *name) {
 HANDLE f=CreateFileW(name,GENERIC_READ,FILE_SHARE_READ,NULL,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,NULL);
 if(f==INVALID_HANDLE_VALUE)return GetLastError()==ERROR_FILE_NOT_FOUND?_wcsdup(L"null"):NULL;
 LARGE_INTEGER length;
 if(!GetFileSizeEx(f,&length)||length.QuadPart<=0||length.QuadPart>CAP){CloseHandle(f);return NULL;}
 DWORD n=(DWORD)length.QuadPart,got=0;
 BYTE *bytes=malloc(n);
 BOOL ok=bytes&&ReadFile(f,bytes,n,&got,NULL)&&got==n;
 CloseHandle(f);
 DATA_BLOB in={n,bytes},out={0,NULL};
 if(ok)ok=CryptUnprotectData(&in,NULL,NULL,NULL,NULL,CRYPTPROTECT_UI_FORBIDDEN,&out);
 free(bytes);
 if(!ok)return NULL;
 wchar_t *text=NULL;
 if(out.cbData>=4&&out.cbData<=CAP&&!(out.cbData%2)){
  text=calloc(1,(size_t)out.cbData+2);
  if(text)memcpy(text,out.pbData,out.cbData);
 }
 SecureZeroMemory(out.pbData,out.cbData);
 LocalFree(out.pbData);
 return text;
}
static const wchar_t *saveStore(const wchar_t *cmd){
 wchar_t *space=NULL;
 unsigned long expected=wcstoul(cmd,&space,10);
 if(!space||*space!=L' '||space==cmd)return L"!Versão inválida.";
 const wchar_t *json=space+1;
 if(wcsncmp(json,L"{\"rev\":",7)!=0||wcstoul(json+7,NULL,10)!=expected+1)return L"!Revisão inválida.";
 size_t len=wcslen(json);
 if(len>24000000||json[len-1]!=L'}')return L"!Arquivo de dados inválido ou grande demais.";
 wchar_t *old=readStore(primary);
 if(!old)return L"!Não foi possível abrir os dados existentes. Verifique seu usuário do Windows.";
 BOOL fresh=wcscmp(old,L"null")==0;
 BOOL match=fresh?(expected==0):(wcsncmp(old,L"{\"rev\":",7)==0&&wcstoul(old+7,NULL,10)==expected);
 SecureZeroMemory(old,wcslen(old)*sizeof(wchar_t));free(old);
 if(!match)return L"!Os dados mudaram. Feche e reabra o Tigre antes de salvar.";
 DATA_BLOB in={(DWORD)(len*sizeof(wchar_t)),(BYTE *)json},out={0,NULL};
 if(!CryptProtectData(&in,TITLE,NULL,NULL,NULL,CRYPTPROTECT_UI_FORBIDDEN,&out))return L"!O Windows não conseguiu proteger o orçamento.";
 wchar_t temp[MAX_PATH],prior[MAX_PATH];
 BOOL ok=path(temp,L"orcamento.tmp")&&path(prior,L"anterior.tmp")&&writeFile(temp,out.pbData,out.cbData);
 LocalFree(out.pbData);
 if(ok&&!fresh){
  ok=CopyFileW(primary,prior,FALSE)&&MoveFileExW(prior,previous,MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH);
 }
 if(ok)ok=MoveFileExW(temp,primary,MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH);
 return ok?L"ok":L"!Falha ao gravar. Verifique o espaço livre e as permissões da pasta do Tigre.";
}
// Exports require a local "Save as" selection outside the WebView callback.
#define WM_TIGRE_EXPORT (WM_APP+22)
static BOOL exporting=FALSE;
static void respond(ICoreWebView2 *sender,const wchar_t *raw,const wchar_t *answer){
 size_t total=38+wcslen(answer);
 wchar_t *reply=calloc(total,sizeof(wchar_t));
 if(reply){
  wmemcpy(reply,raw,37);wcscpy(reply+37,answer);
  ICoreWebView2_PostWebMessageAsString(sender,reply);
  SecureZeroMemory(reply,total*sizeof(wchar_t));free(reply);
 }
}
static const wchar_t *exportFile(wchar_t *suggestion){
 wchar_t *sep=wcschr(suggestion,L'|');
 if(!sep||sep-suggestion<5||sep-suggestion>=80)return L"!Nome de arquivo inválido.";
 *sep=0;
 if(wcsspn(suggestion,L"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.-_")!=wcslen(suggestion))
  return L"!Nome de arquivo inválido.";
 const wchar_t *ext=PathFindExtensionW(suggestion),*filter=NULL;
 if(!wcscmp(ext,L".pdf"))filter=L"Relatório PDF\0*.pdf\0";
 if(!wcscmp(ext,L".tigre"))filter=L"Backup do Tigre\0*.tigre\0";
 if(!wcscmp(ext,L".csv"))filter=L"Lançamentos CSV\0*.csv\0";
 if(!wcscmp(ext,L".ics"))filter=L"Calendário\0*.ics\0";
 if(!filter)return L"!Formato não permitido.";
 wchar_t name[MAX_PATH]={0};wcscpy(name,suggestion);
 OPENFILENAMEW ofn={0};ofn.lStructSize=sizeof(ofn);ofn.hwndOwner=mainWindow;
 ofn.lpstrFile=name;ofn.nMaxFile=MAX_PATH;ofn.lpstrFilter=filter;ofn.nFilterIndex=1;ofn.lpstrDefExt=ext+1;
 ofn.Flags=OFN_PATHMUSTEXIST|OFN_OVERWRITEPROMPT|OFN_NOCHANGEDIR|OFN_EXPLORER;
 if(!GetSaveFileNameW(&ofn))return CommDlgExtendedError()?L"!Não foi possível escolher o destino.":L"!Exportação cancelada.";
 if(_wcsicmp(PathFindExtensionW(name),ext)!=0)return L"!Mantenha a extensão original do arquivo.";
 DWORD n=0;
 if(!CryptStringToBinaryW(sep+1,0,CRYPT_STRING_BASE64,NULL,&n,NULL,NULL)||!n||n>105000000)
  return L"!Não foi possível preparar a exportação.";
 BYTE *bytes=malloc(n);
 if(!bytes)return L"!Memória insuficiente para a exportação.";
 BOOL ok=CryptStringToBinaryW(sep+1,0,CRYPT_STRING_BASE64,bytes,&n,NULL,NULL)&&writeFile(name,bytes,n);
 SecureZeroMemory(bytes,n);free(bytes);
 return ok?L"ok":L"!Não foi possível salvar o arquivo. Verifique o destino e o espaço livre.";
}
static HRESULT CALLBACK message(ICoreWebView2WebMessageReceivedEventHandler *self,ICoreWebView2 *sender,ICoreWebView2WebMessageReceivedEventArgs *args){
 LPWSTR source=NULL,raw=NULL;
 if(FAILED(ICoreWebView2WebMessageReceivedEventArgs_get_Source(args,&source))||!source)return S_OK;
 BOOL trusted=!wcscmp(source,HOME);CoTaskMemFree(source);
 if(!trusted||FAILED(ICoreWebView2WebMessageReceivedEventArgs_TryGetWebMessageAsString(args,&raw))||!raw)return S_OK;
 if(wcslen(raw)>=38&&raw[36]==L'|'){
  const wchar_t *cmd=raw+37,*answer=L"!Operação indisponível.";
  wchar_t *owned=NULL;
  if(!wcscmp(cmd,L"read")||!wcscmp(cmd,L"previous")){
   owned=readStore(!wcscmp(cmd,L"read")?primary:previous);
   answer=owned?owned:L"!Não foi possível ler a cópia local com este usuário do Windows.";
  }else if(!wcsncmp(cmd,L"save ",5))answer=saveStore(cmd+5);
  else if(!wcscmp(cmd,L"folder"))answer=(INT_PTR)ShellExecuteW(mainWindow,L"open",dir,NULL,NULL,SW_SHOW)>32?L"ok":L"!Falha ao abrir a pasta.";
  else if(!wcsncmp(cmd,L"export ",7)){
   if(!exporting&&PostMessageW(mainWindow,WM_TIGRE_EXPORT,0,(LPARAM)raw)){exporting=TRUE;return S_OK;}
   answer=L"!Conclua a exportação em andamento antes de continuar.";
  }
  respond(sender,raw,answer);
  if(owned){SecureZeroMemory(owned,wcslen(owned)*2);free(owned);}
 }
 CoTaskMemFree(raw);
 return S_OK;
}
static HRESULT CALLBACK serve(ICoreWebView2WebResourceRequestedEventHandler *self,ICoreWebView2 *sender,ICoreWebView2WebResourceRequestedEventArgs *args){
 ICoreWebView2WebResourceRequest *req=NULL;
 if(FAILED(ICoreWebView2WebResourceRequestedEventArgs_get_Request(args,&req)))return E_FAIL;
 LPWSTR uri=NULL;ICoreWebView2WebResourceRequest_get_Uri(req,&uri);
 ICoreWebView2WebResourceRequest_Release(req);
 if(uri&&(!wcsncmp(uri,L"https://identitytoolkit.googleapis.com/",39)||!wcsncmp(uri,L"https://securetoken.googleapis.com/",35)||!wcsncmp(uri,L"https://firestore.googleapis.com/",33))){CoTaskMemFree(uri);return S_OK;}
 struct Asset {const wchar_t *url,*type;int id;};
 static const struct Asset assets[]={
  {HOME,L"text/html; charset=utf-8",201},
  {ROOT L"app.js",L"text/javascript; charset=utf-8",202},
  {ROOT L"style.css",L"text/css; charset=utf-8",203},
  {ROOT L"inter.woff2",L"font/woff2",204},
  {ROOT L"tigre.webp",L"image/webp",205},
  {ROOT L"favicon.svg",L"image/svg+xml",206},
  {ROOT L"tigre192.png",L"image/png",207},
 };
 const BYTE *bytes=NULL;DWORD size=0;const WCHAR *type=L"text/plain";
 for(size_t i=0;uri&&i<sizeof(assets)/sizeof(assets[0]);i++){
  if(!wcscmp(uri,assets[i].url)){type=assets[i].type;resource(assets[i].id,&bytes,&size);break;}
 }
 CoTaskMemFree(uri);
 WCHAR headers[640];
 swprintf(headers,640,L"Content-Type: %ls\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\n",type);
 IStream *stream=bytes?SHCreateMemStream(bytes,size):NULL;
 ICoreWebView2WebResourceResponse *res=NULL;
 HRESULT hr=ICoreWebView2Environment_CreateWebResourceResponse(environment,stream,bytes?200:404,bytes?L"OK":L"Not Found",headers,&res);
 if(stream)IStream_Release(stream);
 if(SUCCEEDED(hr)&&res){hr=ICoreWebView2WebResourceRequestedEventArgs_put_Response(args,res);ICoreWebView2WebResourceResponse_Release(res);}
 return hr;
}
static HRESULT CALLBACK nav(ICoreWebView2NavigationStartingEventHandler *self,ICoreWebView2 *sender,ICoreWebView2NavigationStartingEventArgs *args){
 LPWSTR uri=NULL;ICoreWebView2NavigationStartingEventArgs_get_Uri(args,&uri);
 if(!uri||wcscmp(uri,HOME)!=0)ICoreWebView2NavigationStartingEventArgs_put_Cancel(args,TRUE);
 CoTaskMemFree(uri);return S_OK;
}
static HRESULT CALLBACK popup(ICoreWebView2NewWindowRequestedEventHandler *self,ICoreWebView2 *sender,ICoreWebView2NewWindowRequestedEventArgs *args){
 LPWSTR uri=NULL;BOOL user=FALSE;
 ICoreWebView2NewWindowRequestedEventArgs_put_Handled(args,TRUE);
 ICoreWebView2NewWindowRequestedEventArgs_get_IsUserInitiated(args,&user);
 ICoreWebView2NewWindowRequestedEventArgs_get_Uri(args,&uri);
 if(user&&uri&&(!wcscmp(uri,L"https://chatgpt.com/")||!wcscmp(uri,L"https://www.gov.br/investidor/pt-br/investir/antes-de-investir/defina-seus-objetivos/emergencias-e-aposentadoria")))
  ShellExecuteW(mainWindow,L"open",uri,NULL,NULL,SW_SHOW);
 CoTaskMemFree(uri);return S_OK;
}
// Handlers have process lifetime. Only expose IUnknown and the declared callback interface.
#define HANDLER(T,F,G) \
 static HRESULT CALLBACK F##query(T *me,REFIID iid,void **out){ \
  if(!out)return E_POINTER;*out=NULL;GUID own;CLSIDFromString(G,&own); \
  if(!IsEqualGUID(iid,&IID_IUnknown)&&!IsEqualGUID(iid,&own))return E_NOINTERFACE; \
  *out=me;return S_OK;} \
 static ULONG CALLBACK F##add(T *me){return 2;} \
 static ULONG CALLBACK F##release(T *me){return 1;} \
 static T##Vtbl F##vt={F##query,F##add,F##release,F};static T F##obj={&F##vt}
HANDLER(ICoreWebView2WebMessageReceivedEventHandler,message,L"{57213f19-00e6-49fa-8e07-898ea01ecbd2}");
HANDLER(ICoreWebView2WebResourceRequestedEventHandler,serve,L"{ab00b74c-15f1-4646-80e8-e76341d25d71}");
HANDLER(ICoreWebView2NavigationStartingEventHandler,nav,L"{9adbe429-f36d-432b-9ddc-f8881fbd76e3}");
HANDLER(ICoreWebView2NewWindowRequestedEventHandler,popup,L"{d4c185fe-c81c-4989-97af-2d3fa7ab5651}");
static void resize(void){
 if(controller){RECT r;GetClientRect(mainWindow,&r);ICoreWebView2Controller_put_Bounds(controller,r);}
}
static HRESULT CALLBACK controlReady(ICoreWebView2CreateCoreWebView2ControllerCompletedHandler *self,HRESULT hr,ICoreWebView2Controller *result){
 if(FAILED(hr)||!result)return fatal(L"Não foi possível criar a janela WebView2.",hr);
 controller=result;ICoreWebView2Controller_AddRef(controller);
 TRY(ICoreWebView2Controller_get_CoreWebView2(controller,&view));
 ICoreWebView2Settings *settings=NULL;
 TRY(ICoreWebView2_get_Settings(view,&settings));
 ICoreWebView2Settings_put_IsWebMessageEnabled(settings,TRUE);
 ICoreWebView2Settings_put_AreHostObjectsAllowed(settings,FALSE);
 ICoreWebView2Settings_put_AreDefaultContextMenusEnabled(settings,FALSE);
 ICoreWebView2Settings_put_IsStatusBarEnabled(settings,FALSE);
 ICoreWebView2Settings_put_IsScriptEnabled(settings,TRUE);
 ICoreWebView2Settings_Release(settings);
 EventRegistrationToken token;
 TRY(ICoreWebView2_add_WebMessageReceived(view,&messageobj,&token));
 TRY(ICoreWebView2_add_NavigationStarting(view,&navobj,&token));
 TRY(ICoreWebView2_add_NewWindowRequested(view,&popupobj,&token));
 TRY(ICoreWebView2_add_WebResourceRequested(view,&serveobj,&token));
 TRY(ICoreWebView2_AddWebResourceRequestedFilter(view,L"*",COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL));
 resize();ICoreWebView2Controller_put_IsVisible(controller,TRUE);
 TRY(ICoreWebView2_Navigate(view,HOME));
 return S_OK;
}
HANDLER(ICoreWebView2CreateCoreWebView2ControllerCompletedHandler,controlReady,L"{6c4819f3-c9b7-4260-8127-c9f5bde7f68c}");
static HRESULT CALLBACK envReady(ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *self,HRESULT hr,ICoreWebView2Environment *result){
 if(FAILED(hr)||!result)return fatal(L"Instale ou atualize o Microsoft Edge WebView2 Runtime e tente novamente.",hr);
 environment=result;ICoreWebView2Environment_AddRef(result);
 TRY(ICoreWebView2Environment_CreateCoreWebView2Controller(result,mainWindow,&controlReadyobj));
 return S_OK;
}
HANDLER(ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler,envReady,L"{4e8a3389-c9d8-4bd2-b6b5-124fee6cc14d}");
static LRESULT CALLBACK dispatch(HWND w,UINT code,WPARAM wp,LPARAM lp){
 switch(code){
  case WM_TIGRE_EXPORT:{
   wchar_t *raw=(wchar_t*)lp;
   const wchar_t *answer=exportFile(raw+37+7);
   respond(view,raw,answer);CoTaskMemFree(raw);exporting=FALSE;
   return 0;
  }
  case WM_SIZE:resize();return 0;
  case WM_MOVE:if(controller)ICoreWebView2Controller_NotifyParentWindowPositionChanged(controller);break;
  case WM_SETFOCUS:if(controller)ICoreWebView2Controller_MoveFocus(controller,COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);return 0;
  case WM_GETMINMAXINFO:((MINMAXINFO*)lp)->ptMinTrackSize=(POINT){440,550};return 0;
  case WM_DESTROY:PostQuitMessage(0);return 0;
 }
 return DefWindowProcW(w,code,wp,lp);
}
typedef HRESULT (STDAPICALLTYPE *StartFn)(PCWSTR,PCWSTR,ICoreWebView2EnvironmentOptions*,ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler*);
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE unused,PWSTR cmd,int show){
 HANDLE single=CreateMutexW(NULL,FALSE,L"Local\\TigreFinanceiro-Beta3");
 if(!single||GetLastError()==ERROR_ALREADY_EXISTS){
  HWND old=FindWindowW(CLASS,NULL);if(old){ShowWindow(old,SW_RESTORE);SetForegroundWindow(old);}return 0;
 }
 if(!paths())return fatal(L"Não foi possível abrir a pasta de dados local.",E_FAIL);
 wchar_t loader[MAX_PATH],tmp[MAX_PATH],license[MAX_PATH]; const BYTE *bytes=NULL;DWORD size=0;
 if(!path(loader,L"WebView2Loader.dll")||!path(tmp,L"loader.tmp")||!resource(200,&bytes,&size)||!writeFile(tmp,bytes,size)||!MoveFileExW(tmp,loader,MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH))
  return fatal(L"Falha ao preparar o componente WebView2 na pasta local do Tigre.",E_FAIL);
 if(path(license,L"Licencas.txt")&&resource(208,&bytes,&size))writeFile(license,bytes,size);
 HMODULE dll=LoadLibraryExW(loader,NULL,LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR|LOAD_LIBRARY_SEARCH_SYSTEM32);
 StartFn start=dll?(StartFn)(void *)GetProcAddress(dll,"CreateCoreWebView2EnvironmentWithOptions"):NULL;
 if(!start)return fatal(L"O componente WebView2 não pôde ser carregado.",E_FAIL);
 if(FAILED(CoInitializeEx(NULL,COINIT_APARTMENTTHREADED)))return fatal(L"Não foi possível iniciar o Windows COM.",E_FAIL);
 WNDCLASSW wc={0};
 wc.hInstance=instance;wc.lpszClassName=CLASS;wc.lpfnWndProc=dispatch;
 wc.hCursor=LoadCursorW(NULL,IDC_ARROW);wc.hIcon=LoadIconW(instance,MAKEINTRESOURCEW(101));
 wc.hbrBackground=(HBRUSH)GetStockObject(BLACK_BRUSH);
 if(!RegisterClassW(&wc))return fatal(L"Falha ao registrar a janela.",E_FAIL);
 RECT screen={0};SystemParametersInfoW(SPI_GETWORKAREA,0,&screen,0);
 int width=min(1420,screen.right-screen.left),height=min(960,screen.bottom-screen.top);
 mainWindow=CreateWindowExW(0,CLASS,TITLE,WS_OVERLAPPEDWINDOW,(screen.right+screen.left-width)/2,(screen.bottom+screen.top-height)/2,width,height,NULL,NULL,instance,NULL);
 if(!mainWindow)return fatal(L"Não foi possível criar a janela.",E_FAIL);
 ShowWindow(mainWindow,show);UpdateWindow(mainWindow);
 HRESULT status=start(NULL,profile,NULL,&envReadyobj);
 if(FAILED(status))fatal(L"Instale o Microsoft Edge WebView2 Runtime (Evergreen) e reabra o Tigre.",status);
 MSG msg;while(GetMessageW(&msg,NULL,0,0)>0){TranslateMessage(&msg);DispatchMessageW(&msg);}
 if(controller)ICoreWebView2Controller_Close(controller);
 if(view)ICoreWebView2_Release(view);
 if(controller)ICoreWebView2Controller_Release(controller);
 if(environment)ICoreWebView2Environment_Release(environment);
 CoUninitialize();CloseHandle(single);return 0;
}
