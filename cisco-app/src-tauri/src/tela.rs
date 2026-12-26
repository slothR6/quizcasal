// O que a transmissão de tela precisa do Windows: a lista de janelas abertas, a escolha rápida
// e a janela transparente onde aparecem os riscos.
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};

#[derive(Serialize)]
pub struct Janela {
    id: i64,
    titulo: String,
}

#[derive(Clone, Copy, PartialEq)]
struct Area {
    x: i32,
    y: i32,
    l: u32,
    a: u32,
}

#[cfg(windows)]
mod win {
    use super::{Area, Janela};
    use windows::{
        core::{w, BOOL, PCWSTR},
        Win32::{
            Foundation::{HWND, LPARAM, RECT},
            System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED},
            Graphics::{
                Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS},
                Gdi::{EnumDisplayDevicesW, DISPLAY_DEVICEW},
            },
            UI::Accessibility::{
                CUIAutomation, IUIAutomation, IUIAutomationElement, IUIAutomationInvokePattern, IUIAutomationSelectionItemPattern, IUIAutomationTogglePattern,
                ToggleState_Off, TreeScope, TreeScope_Children, TreeScope_Subtree, UIA_InvokePatternId, UIA_SelectionItemPatternId, UIA_TogglePatternId,
                UIA_WindowControlTypeId,
            },
            UI::WindowsAndMessaging::{
                EnumWindows, GetWindowLongPtrW, GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindow, IsWindowVisible, FindWindowW, GWL_EXSTYLE, WS_EX_TOOLWINDOW,
            },
        },
    };

    pub fn titulo(h: HWND) -> String {
        let mut t = [0u16; 512];
        let n = unsafe { GetWindowTextW(h, &mut t) };
        String::from_utf16_lossy(&t[..n as usize])
    }

    unsafe extern "system" fn juntar(h: HWND, saida: LPARAM) -> BOOL {
        let lista = &mut *(saida.0 as *mut Vec<HWND>);
        lista.push(h);
        true.into()
    }
    pub fn todas() -> Vec<HWND> {
        let mut lista: Vec<HWND> = Vec::new();
        let _ = unsafe { EnumWindows(Some(juntar), LPARAM(&mut lista as *mut _ as isize)) };
        lista
    }

    pub fn titulos() -> Vec<String> {
        todas().into_iter().map(titulo).collect()
    }

    /// As mesmas janelas que aparecem na barra de tarefas. Só lê os títulos: não mexe em nenhum programa.
    pub fn abertas() -> Vec<Janela> {
        let area_de_trabalho = unsafe { FindWindowW(w!("Progman"), PCWSTR::null()) }.unwrap_or_default();
        todas()
            .into_iter()
            .filter(|&h| unsafe {
                let mut dono = 0;
                GetWindowThreadProcessId(h, Some(&mut dono));
                let mut oculta = 0u32;
                let _ = DwmGetWindowAttribute(h, DWMWA_CLOAKED, &mut oculta as *mut _ as *mut _, 4);
                IsWindowVisible(h).as_bool()
                    && !IsIconic(h).as_bool()
                    && oculta == 0
                    && h != area_de_trabalho
                    && dono != std::process::id()
                    && GetWindowLongPtrW(h, GWL_EXSTYLE) as u32 & WS_EX_TOOLWINDOW.0 == 0
            })
            .map(|h| Janela { id: h.0 as i64, titulo: titulo(h) })
            .filter(|j| !j.titulo.trim().is_empty())
            .collect()
    }

    /// Onde a janela está agora. None: fechou ou está minimizada.
    pub fn area(id: i64) -> Option<Area> {
        let h = HWND(id as *mut _);
        let mut r = RECT::default();
        unsafe {
            if !IsWindow(Some(h)).as_bool() || IsIconic(h).as_bool() {
                return None;
            }
            DwmGetWindowAttribute(h, DWMWA_EXTENDED_FRAME_BOUNDS, &mut r as *mut _ as *mut _, size_of::<RECT>() as u32).ok()?;
        }
        Some(Area { x: r.left, y: r.top, l: (r.right - r.left).max(1) as u32, a: (r.bottom - r.top).max(1) as u32 })
    }

    struct Leitor(IUIAutomation);
    impl Leitor {
        fn dentro(&self, e: &IUIAutomationElement, alcance: TreeScope) -> Vec<IUIAutomationElement> {
            let achar = || unsafe {
                let l = e.FindAll(alcance, &self.0.CreateTrueCondition()?)?;
                (0..l.Length()?).map(|i| l.GetElement(i)).collect::<windows::core::Result<Vec<_>>>()
            };
            achar().unwrap_or_default()
        }

        /// Desce só pela moldura do WebView2 até a janelinha de escolha. Não encosta na página:
        /// ler a página ligaria o modo de acessibilidade dela, que pesa.
        fn seletor(&self, principal: HWND) -> Option<IUIAutomationElement> {
            let mut e = unsafe { self.0.ElementFromHandle(principal) }.ok()?;
            for c in ["WRY_WEBVIEW", "Chrome_WidgetWin_1", "RootView"] {
                e = self.dentro(&e, TreeScope_Children).into_iter().find(|f| classe(f) == c)?;
            }
            self.dentro(&e, TreeScope_Children).into_iter().find(|f| unsafe { f.CurrentControlType() } == Ok(UIA_WindowControlTypeId))
        }
    }
    fn classe(e: &IUIAutomationElement) -> String {
        unsafe { e.CurrentClassName() }.unwrap_or_default().to_string()
    }
    fn nome(e: &IUIAutomationElement) -> String {
        unsafe { e.CurrentName() }.unwrap_or_default().to_string().trim().to_string()
    }
    fn ativo(e: &IUIAutomationElement) -> bool {
        unsafe { e.CurrentIsEnabled() }.is_ok_and(|v| v.as_bool())
    }

    /// O WebView2 sempre pergunta o que transmitir e não tem como pular a pergunta. Como a pessoa já escolheu
    /// no nosso botão, aqui a resposta é dada por ela: marca a janela, liga o som e confirma.
    /// Se algo não bater, a janelinha continua aberta para escolher à mão.
    pub fn escolher(principal: HWND, id: i64) -> bool {
        let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
        let Ok(leitor) = (unsafe { CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER) }).map(Leitor) else { return false };
        let mut apareceu = false;
        let mut marcou = false;
        for _ in 0..100 {
            std::thread::sleep(std::time::Duration::from_millis(60));
            let Some(s) = leitor.seletor(principal) else {
                if apareceu {
                    return marcou;
                }
                continue;
            };
            apareceu = true;
            let partes = leitor.dentro(&s, TreeScope_Subtree);
            // o título é lido na hora: o de um navegador muda com a página
            let alvo = titulo(HWND(id as *mut _));
            let Some(item) = partes.iter().find(|e| classe(e) == "DesktopMediaSourceView" && nome(e) == alvo.trim()) else { continue };
            unsafe {
                match item.GetCurrentPatternAs::<IUIAutomationSelectionItemPattern>(UIA_SelectionItemPatternId) {
                    Ok(p) => drop(p.Select()),
                    Err(_) => drop(item.SetFocus()),
                }
                for e in partes.iter().filter(|e| classe(e) == "EdgeToggleButton") {
                    if let Ok(p) = e.GetCurrentPatternAs::<IUIAutomationTogglePattern>(UIA_TogglePatternId) {
                        if p.CurrentToggleState() == Ok(ToggleState_Off) {
                            let _ = p.Toggle();
                        }
                    }
                }
                // Compartilhar vem antes de Cancelar e só acende com algo marcado
                if let Some(b) = partes.iter().find(|e| classe(e) == "MdTextButton").filter(|b| ativo(b)) {
                    if let Ok(p) = b.GetCurrentPatternAs::<IUIAutomationInvokePattern>(UIA_InvokePatternId) {
                        marcou = p.Invoke().is_ok();
                    }
                }
            }
        }
        false
    }

    /// O WebView2 numera as telas pela ordem do EnumDisplayDevices; o Tauri, pelo nome.
    pub fn nome_da_tela(n: u32) -> Option<String> {
        let mut d = DISPLAY_DEVICEW { cb: size_of::<DISPLAY_DEVICEW>() as u32, ..Default::default() };
        unsafe { EnumDisplayDevicesW(None, n, &mut d, 0) }.as_bool().then(|| {
            let fim = d.DeviceName.iter().position(|&c| c == 0).unwrap_or(d.DeviceName.len());
            String::from_utf16_lossy(&d.DeviceName[..fim])
        })
    }
}

#[cfg(not(windows))]
mod win {
    use super::{Area, Janela};
    pub fn abertas() -> Vec<Janela> {
        Vec::new()
    }
    pub fn titulos() -> Vec<String> {
        Vec::new()
    }
    pub fn area(_: i64) -> Option<Area> {
        None
    }
    pub fn escolher(_: (), _: i64) -> bool {
        false
    }
    pub fn nome_da_tela(_: u32) -> Option<String> {
        None
    }
}

#[tauri::command(async)]
pub fn janelas_abertas() -> Vec<Janela> {
    win::abertas()
}

#[tauri::command(async)]
pub fn escolher_no_seletor(app: AppHandle, janela: i64) -> bool {
    #[cfg(windows)]
    let principal = app.get_webview_window("main").and_then(|j| j.hwnd().ok()).map(|h| windows::Win32::Foundation::HWND(h.0));
    #[cfg(not(windows))]
    let principal = app.get_webview_window("main").map(|_| ());
    principal.is_some_and(|p| win::escolher(p, janela))
}

/// O antitrapaça do Valorant pode estranhar janelas por cima do jogo. Com ele aberto, o programa não põe nenhuma.
pub fn valorant_aberto() -> bool {
    win::titulos().iter().any(|t| t.trim() == "VALORANT")
}

/// Abre a camada transparente em cima do que está sendo transmitido: uma janela (acompanha se ela andar) ou uma tela.
/// Devolve false se não pode abrir agora.
#[tauri::command]
pub async fn abrir_risco(app: AppHandle, janela: Option<i64>, tela: Option<u32>) -> tauri::Result<bool> {
    if app.get_webview_window("risco").is_some() {
        return Ok(true);
    }
    if valorant_aberto() {
        return Ok(false);
    }
    let monitores = app.available_monitors()?;
    let nome = tela.and_then(win::nome_da_tela);
    let monitor = monitores.iter().find(|m| nome.is_some() && m.name() == nome.as_ref()).cloned().or(app.primary_monitor()?);
    let onde = move || match janela {
        Some(id) => win::area(id),
        None => monitor.as_ref().map(|m| Area { x: m.position().x, y: m.position().y, l: m.size().width, a: m.size().height }),
    };
    let j = WebviewWindowBuilder::new(&app, "risco", WebviewUrl::App("risco.html".into()))
        .title("Cisco Voice, desenho")
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .content_protected(true) // fica fora da transmissão: quem assiste já desenha do lado de lá
        .use_https_scheme(true)
        .additional_browser_args(crate::ARGUMENTOS)
        .build()?;
    j.set_ignore_cursor_events(true)?;
    std::thread::spawn(move || {
        let mut antes = None;
        while j.app_handle().get_webview_window("risco").is_some() {
            if valorant_aberto() {
                let _ = j.app_handle().emit_to("main", "risco-parar", ()); // abriram o jogo com a camada no ar
                let _ = j.destroy();
                break;
            }
            let agora = onde();
            if agora != antes {
                match agora {
                    Some(r) => {
                        let _ = j.set_position(PhysicalPosition::new(r.x, r.y));
                        let _ = j.set_size(PhysicalSize::new(r.l, r.a));
                        let _ = j.show();
                    }
                    None => drop(j.hide()),
                }
                antes = agora;
            }
            std::thread::sleep(std::time::Duration::from_millis(200));
        }
    });
    Ok(true)
}

/// Liga a caneta de quem transmite: a camada passa a receber o mouse. Desligada, os cliques atravessam.
#[tauri::command]
pub fn riscar(app: AppHandle, ativo: bool) -> tauri::Result<()> {
    if let Some(j) = app.get_webview_window("risco") {
        j.set_ignore_cursor_events(!ativo)?;
        if ativo {
            j.set_focus()?;
        }
        app.emit_to("risco", "risco-modo", ativo)?;
    }
    Ok(())
}

#[tauri::command]
pub fn fechar_risco(app: AppHandle) {
    if let Some(j) = app.get_webview_window("risco") {
        let _ = j.destroy();
    }
}

/// Só no teste automático: a camada fica fora de qualquer captura, e o teste precisa vê-la.
#[cfg(feature = "teste")]
#[tauri::command]
pub fn deixar_fotografar(app: AppHandle) -> tauri::Result<()> {
    app.get_webview_window("risco").map_or(Ok(()), |j| j.set_content_protected(false))
}
