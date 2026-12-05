#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod engine;
mod supervisor;
mod instance;

use engine::Request;
use supervisor::Supervisor;
use serde_json::Value;
use std::sync::{Arc, Mutex};
use tauri::{
    menu::MenuBuilder, tray::TrayIconBuilder, Manager, State, WebviewWindowBuilder, WindowEvent,
};

type Recorder = Arc<Mutex<Supervisor>>;

#[tauri::command]
async fn recorder(state: State<'_, Recorder>, request: Request) -> Result<Value, &'static str> {
    let (operation, arguments) = request.operation()?;
    let engine = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let mut holder = engine.try_lock().map_err(|_| "collector_busy")?;
        holder.call(operation, arguments)
    })
    .await
    .map_err(|_| "collector_unavailable")?
}

// Only the fixed first-party account site can be opened by this command.
#[tauri::command]
fn open_bba_account() -> Result<(), &'static str> {
    let root = std::env::var_os("SystemRoot").ok_or("browser_unavailable")?;
    std::process::Command::new(std::path::PathBuf::from(root).join("explorer.exe"))
        .arg("https://bbasaker.com/landing-03/")
        .spawn().map(|_| ()).map_err(|_| "browser_unavailable")
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![recorder, open_bba_account])
        .setup(|app| {
            let local_data = app.path().app_local_data_dir()?;
            // Acquire before creating a window, watchdog or collector.
            // Keep the handle in managed state until application shutdown.
            match instance::InstanceGuard::acquire(&local_data) {
                Ok(guard) => { app.manage(guard); }
                Err(error) if instance::already_running(&error) => {
                    instance::notify("BBA is already running. Open it from the system tray.\nBBA يعمل بالفعل. افتحه من شريط النظام.");
                    app.handle().exit(0);
                    return Ok(());
                }
                Err(error) => {
                    instance::notify("BBA could not lock its local data. Check the data folder permissions.\nتعذر تأمين مجلد بيانات BBA. تحقق من صلاحيات المجلد.");
                    return Err(error.into());
                }
            }
            let executable = std::env::current_exe()?;
            let recorder = Arc::new(Mutex::new(Supervisor::new(
                executable.parent().expect("application directory").to_path_buf(),
                local_data,
            )));
            app.manage(Arc::clone(&recorder));
            // Native watchdog also runs while the WebView is hidden or suspended.
            let weak = Arc::downgrade(&recorder);
            std::thread::spawn(move || loop {
                std::thread::sleep(std::time::Duration::from_secs(1));
                let Some(recorder) = weak.upgrade() else { break };
                if let Ok(mut supervisor) = recorder.try_lock() {
                    supervisor.probe_if_due();
                };
            });
            let config = &app.config().app.windows[0];
            let window = WebviewWindowBuilder::from_config(app, config)?
                .on_navigation(|url| {
                    url.scheme() == "http" && url.host_str() == Some("tauri.localhost")
                })
                .build()?;
            let window_for_close = window.clone();
            window.on_window_event(move |event| {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    // Fixed local lifecycle notifications; no user content or new IPC permissions.
                    if window_for_close.hide().is_ok() {
                        let _ = window_for_close.eval("document.dispatchEvent(new Event('bba:desktop-hidden'))");
                    }
                }
            });
            let menu = MenuBuilder::new(app)
                .text("show", "Open BBA / افتح BBA")
                .text("quit", "Stop recording and quit / أوقف التسجيل واخرج")
                .build()?;
            TrayIconBuilder::with_id("bba-tray")
                .icon(app.default_window_icon().expect("BBA icon").clone())
                .tooltip("BBA — PC Black Box AI")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            if window.show().is_ok() {
                                let _ = window.eval("document.dispatchEvent(new Event('bba:desktop-shown'))");
                                let _ = window.set_focus();
                            }
                        }
                    }
                    "quit" => {
                        let handle = app.clone();
                        tauri::async_runtime::spawn_blocking(move || {
                            if let Ok(mut engine) = handle.state::<Recorder>().lock() {
                                engine.shutdown();
                            }
                            handle.exit(0);
                        });
                    }
                    _ => (),
                })
                .build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("start BBA desktop");
}
