// Atalho com qualquer tecla ou botão do mouse. Só pergunta ao Windows se ela está apertada: a tecla continua valendo
// no jogo, e nada do que é digitado é lido ou guardado.
use serde::Deserialize;
use std::sync::atomic::{AtomicU32, Ordering};
use tauri::{AppHandle, Emitter};

#[derive(Deserialize)]
pub struct Tecla {
    acao: String,
    vk: i32,
    mods: Vec<i32>,
}

/// Cada lista nova aposenta a vigia da anterior.
static VEZ: AtomicU32 = AtomicU32::new(0);

/// (está apertada, foi apertada desde a última pergunta): a segunda pega o toque mais rápido que a vigia.
#[cfg(windows)]
fn estado(vk: i32) -> (bool, bool) {
    let e = unsafe { windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState(vk) };
    (e < 0, e & 1 != 0)
}
#[cfg(not(windows))]
fn estado(_: i32) -> (bool, bool) {
    (false, false)
}

#[tauri::command]
pub fn vigiar_teclas(app: AppHandle, teclas: Vec<Tecla>) {
    let vez = VEZ.fetch_add(1, Ordering::SeqCst) + 1;
    if teclas.is_empty() {
        return;
    }
    std::thread::spawn(move || {
        // começa como apertada: a tecla que acabou de ser escolhida nos ajustes não dispara na hora
        let mut antes = vec![true; teclas.len()];
        while VEZ.load(Ordering::SeqCst) == vez {
            for (t, antes) in teclas.iter().zip(antes.iter_mut()) {
                let (agora, tocou) = estado(t.vk);
                if (agora || tocou) && !*antes && t.mods.iter().all(|&m| estado(m).0) {
                    let _ = app.emit_to("main", "tecla", &t.acao);
                }
                *antes = agora;
            }
            std::thread::sleep(std::time::Duration::from_millis(15));
        }
    });
}
