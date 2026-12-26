// Quadrinho transparente por cima do jogo durante a ligação: quem está falando e se o microfone está desligado.
use tauri::{AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};

const LARGURA: f64 = 290.0;
const ALTURA: f64 = 150.0;

/// canto: "cima-esquerda", "cima-direita", "baixo-esquerda" ou "baixo-direita". Os cliques atravessam.
// async: criar janela dentro de um comando síncrono trava no Windows
#[tauri::command]
pub async fn abrir_sobre(app: AppHandle, canto: String) -> tauri::Result<()> {
    let j = match app.get_webview_window("sobre") {
        Some(j) => j,
        None => {
            let j = WebviewWindowBuilder::new(&app, "sobre", WebviewUrl::App("sobre.html".into()))
                .title("Cisco Voice, por cima do jogo")
                .inner_size(LARGURA, ALTURA)
                .transparent(true)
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
                .additional_browser_args(crate::ARGUMENTOS)
                .build()?;
            j.set_ignore_cursor_events(true)?;
            j
        }
    };
    if let Some(m) = app.primary_monitor()? {
        let e = m.scale_factor();
        let (l, a) = ((LARGURA * e) as i32, (ALTURA * e) as i32);
        let (p, t) = (m.position(), m.size());
        let x = if canto.ends_with("direita") { p.x + t.width as i32 - l } else { p.x };
        let y = if canto.starts_with("baixo") { p.y + t.height as i32 - a } else { p.y };
        j.set_position(PhysicalPosition::new(x, y))?;
    }
    Ok(())
}

/// Escondido, não custa nada para o jogo.
#[tauri::command]
pub fn ver_sobre(app: AppHandle, ver: bool) -> tauri::Result<()> {
    match app.get_webview_window("sobre") {
        Some(j) if ver => j.show().and_then(|_| j.set_always_on_top(true)),
        Some(j) => j.hide(),
        None => Ok(()),
    }
}

#[tauri::command]
pub fn fechar_sobre(app: AppHandle) {
    if let Some(j) = app.get_webview_window("sobre") {
        let _ = j.destroy();
    }
}
