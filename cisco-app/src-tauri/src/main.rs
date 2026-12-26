// Casca do Cisco Voice: janela, ícone perto do relógio, janelinha de ligação e permissão do microfone.
// A interface e a call ficam em ../src e rodam no WebView2, que já vem no Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod teclas;
mod tela;

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

/// Passado pelo Windows quando o programa abre junto com o computador.
const ESCONDIDO: &str = "--escondido";

// Os três primeiros são os que o wry já usa. O WebRtcAllowInputVolumeAdjustment baixava sozinho o volume do microfone
// no Windows; sem ele, o nivelamento da voz continua, só que dentro do programa. O resto mantém o toque e a call vivos
// com a janela escondida. Memória: as janelinhas usam o mesmo processo da principal, e nenhum fica de reserva.
#[cfg(not(feature = "teste"))]
const ARGUMENTOS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,WebRtcAllowInputVolumeAdjustment,SpareRendererForSitePerProcess \
    --process-per-site \
    --autoplay-policy=no-user-gesture-required \
    --disable-background-timer-throttling --disable-renderer-backgrounding";

// Só no programa gerado para o teste automático: abre a porta de depuração.
#[cfg(feature = "teste")]
const ARGUMENTOS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,WebRtcAllowInputVolumeAdjustment,SpareRendererForSitePerProcess \
    --process-per-site \
    --autoplay-policy=no-user-gesture-required \
    --disable-background-timer-throttling --disable-renderer-backgrounding \
    --remote-debugging-port=9333";

fn abrir(app: &AppHandle) {
    if let Some(j) = app.get_webview_window("main") {
        let _ = j.show();
        let _ = j.unminimize();
        #[cfg(windows)]
        desenhar(&j);
        let _ = j.set_focus();
    }
}

#[tauri::command]
fn mostrar_janela(app: AppHandle) {
    abrir(&app);
}

#[tauri::command]
fn fechar_aviso(app: AppHandle) {
    if let Some(a) = app.get_webview_window("aviso") {
        let _ = a.destroy();
    }
}

/// Janelinha por cima de tudo, no canto. Não pega o foco, para não tirar ninguém do jogo.
// async: criar janela dentro de um comando síncrono trava no Windows
#[tauri::command]
async fn mostrar_aviso(app: AppHandle, nome: String, cor: String) -> tauri::Result<()> {
    no_canto(&app, "aviso", "Ligação", format!("nome={}&cor={}", codificar(&nome), codificar(&cor))).map(|_| ())
}

/// Mensagem nova. Devolve true se a janelinha já estava aberta: aí quem chamou manda o texto por evento.
#[tauri::command]
async fn mostrar_recado(app: AppHandle, nome: String, cor: String, texto: String) -> tauri::Result<bool> {
    let dados = format!("nome={}&cor={}&texto={}", codificar(&nome), codificar(&cor), codificar(&texto));
    no_canto(&app, "recado", "Mensagem", dados)
}

#[tauri::command]
fn fechar_recado(app: AppHandle) {
    if let Some(a) = app.get_webview_window("recado") {
        let _ = a.destroy();
    }
}

fn codificar(t: &str) -> String {
    t.bytes().map(|b| format!("%{b:02X}")).collect()
}

fn no_canto(app: &AppHandle, rotulo: &str, titulo: &str, dados: String) -> tauri::Result<bool> {
    if app.get_webview_window(rotulo).is_some() {
        return Ok(true);
    }
    // com o Valorant aberto, nada fica por cima: toca o som e pisca na barra de tarefas
    if tela::valorant_aberto() {
        chamar_atencao(app);
        return Ok(false);
    }
    let url = format!("aviso.html?{dados}");
    let (larg, alt) = (350.0, 92.0);
    let j = WebviewWindowBuilder::new(app, rotulo, WebviewUrl::App(url.into()))
        .title(titulo)
        .inner_size(larg, alt)
        .decorations(false)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .content_protected(true) // não aparece para quem assiste à tela transmitida
        .visible(false)
        .use_https_scheme(true)
        .additional_browser_args(ARGUMENTOS)
        .build()?;
    if let Some(m) = app.primary_monitor()? {
        let area = m.work_area();
        let e = m.scale_factor();
        j.set_position(PhysicalPosition::new(
            area.position.x + area.size.width as i32 - ((larg + 16.0) * e) as i32,
            area.position.y + area.size.height as i32 - ((alt + 16.0) * e) as i32,
        ))?;
    }
    j.show()?;
    chamar_atencao(app);
    Ok(false)
}

fn chamar_atencao(app: &AppHandle) {
    if let Some(p) = app.get_webview_window("main") {
        let _ = p.request_user_attention(Some(tauri::UserAttentionType::Informational));
    }
}

/// O microfone é a razão de existir do programa: libera sem a pergunta do navegador. Idem para "Colar".
/// Só para as páginas do próprio app; qualquer outra permissão segue o padrão do WebView2.
#[cfg(windows)]
fn liberar_permissoes(j: &tauri::WebviewWindow) -> tauri::Result<()> {
    use webview2_com::{Microsoft::Web::WebView2::Win32::*, PermissionRequestedEventHandler};
    j.with_webview(|w| unsafe {
        let Ok(nucleo) = w.controller().CoreWebView2() else { return };
        let mut ficha = 0;
        let _ = nucleo.add_PermissionRequested(
            &PermissionRequestedEventHandler::create(Box::new(|_, pedido| {
                if let Some(p) = pedido {
                    let mut tipo = COREWEBVIEW2_PERMISSION_KIND_UNKNOWN_PERMISSION;
                    p.PermissionKind(&mut tipo)?;
                    if tipo == COREWEBVIEW2_PERMISSION_KIND_MICROPHONE || tipo == COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ {
                        p.SetState(COREWEBVIEW2_PERMISSION_STATE_ALLOW)?;
                    }
                }
                Ok(())
            })),
            &mut ficha,
        );
    })
}

/// Com outro programa na frente, o WebView2 solta o que não está usando. A ligação e a música continuam.
#[tauri::command]
fn aliviar_memoria(janela: tauri::WebviewWindow, sim: bool) -> tauri::Result<()> {
    #[cfg(windows)]
    janela.with_webview(move |w| unsafe {
        use webview2_com::Microsoft::Web::WebView2::Win32::*;
        use windows::core::Interface;
        let nivel = if sim { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL };
        if let Ok(n) = w.controller().CoreWebView2().and_then(|n| n.cast::<ICoreWebView2_19>()) {
            let _ = n.SetMemoryUsageTargetLevel(nivel);
        }
    })?;
    #[cfg(not(windows))]
    let _ = (janela, sim);
    Ok(())
}

/// Minimizada ou escondida, a janela não precisa ser desenhada.
#[cfg(windows)]
fn desenhar(j: &tauri::WebviewWindow) {
    let ver = j.is_visible().unwrap_or(true) && !j.is_minimized().unwrap_or(false);
    let _ = j.with_webview(move |w| unsafe {
        let _ = w.controller().SetIsVisible(ver);
    });
}

/// O Playwright finge que a página está sempre à vista: o teste pergunta direto ao WebView2.
#[cfg(feature = "teste")]
#[tauri::command]
async fn desenhando(janela: tauri::WebviewWindow) -> bool {
    let (diz, ouve) = std::sync::mpsc::channel();
    #[cfg(windows)]
    let _ = janela.with_webview(move |w| unsafe {
        let mut v = Default::default();
        let _ = w.controller().IsVisible(&mut v);
        let _ = diz.send(v.as_bool());
    });
    #[cfg(not(windows))]
    let _ = (janela, diz.send(true));
    ouve.recv().unwrap_or(true)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| abrir(app)))
        .plugin(tauri_plugin_autostart::Builder::new().args([ESCONDIDO]).build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            mostrar_janela,
            aliviar_memoria,
            mostrar_aviso,
            fechar_aviso,
            mostrar_recado,
            fechar_recado,
            tela::janelas_abertas,
            tela::escolher_no_seletor,
            tela::abrir_risco,
            tela::riscar,
            tela::fechar_risco,
            teclas::vigiar_teclas,
            #[cfg(feature = "teste")]
            tela::deixar_fotografar,
            #[cfg(feature = "teste")]
            desenhando
        ])
        .setup(|app| {
            let janela = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Cisco Voice")
                .inner_size(1180.0, 780.0)
                .min_inner_size(820.0, 580.0)
                .decorations(false) // a barra de título é desenhada pelo programa, na cor do tema
                .background_color(tauri::window::Color(18, 20, 26, 255))
                .center()
                .visible(false)
                .use_https_scheme(true)
                .additional_browser_args(ARGUMENTOS)
                .build()?;
            #[cfg(windows)]
            liberar_permissoes(&janela)?;
            if !std::env::args().any(|a| a == ESCONDIDO) {
                janela.show()?;
            }

            let menu = Menu::with_items(
                app,
                &[
                    &MenuItem::with_id(app, "abrir", "Abrir Cisco Voice", true, None::<&str>)?,
                    &MenuItem::with_id(app, "sair", "Sair", true, None::<&str>)?,
                ],
            )?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().expect("ícone embutido").clone())
                .tooltip("Cisco Voice")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id.as_ref() {
                    "abrir" => abrir(app),
                    "sair" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|icone, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                        abrir(icone.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        // O X só esconde, para o toque continuar chegando. Sair de verdade é pelo ícone perto do relógio.
        .on_window_event(|j, e| {
            if let (WindowEvent::CloseRequested { api, .. }, "main") = (e, j.label()) {
                api.prevent_close();
                let _ = j.hide();
            }
            #[cfg(windows)]
            if matches!(e, WindowEvent::Resized(_) | WindowEvent::Focused(_)) && j.label() == "main" {
                if let Some(j) = j.app_handle().get_webview_window("main") {
                    desenhar(&j);
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("não foi possível abrir o Cisco Voice");
}
